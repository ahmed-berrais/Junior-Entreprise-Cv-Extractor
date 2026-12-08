"""
S1-33 · Profile embeddings with Gemini.

An embedding is a list of EMBED_DIMENSIONS numbers that represents the meaning
of a profile, so search (S2-13) can find "object detection with YOLO" when a
recruiter types "computer vision".

 - build_profile_text(profile): the text that describes what the candidate does.
   Name and contact details are left out: they carry no meaning for search.
 - embed(text, task="document" | "query"): calls the Gemini embedding model.
   Profiles use "document", search queries use "query".

Search embeds the query on the web side, in TypeScript. Both sides must use the
same model and size: GEMINI_EMBED_MODEL and EMBED_DIMENSIONS.

Never log the profile text or the vector.
"""
from __future__ import annotations

import json
import logging
import math
import os
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

import httpx
from google import genai
from google.genai import errors, types

from cv_worker.ai.errors import (
    AiTimeout,
    ExtractionFailed,
    InvalidOutput,
    ProviderError,
    QuotaExhausted,
    RateLimited,
)
from cv_worker.ai.gemini import _retry_after, make_client
from cv_worker.schema import CandidateProfile

log = logging.getLogger("cv_worker.ai")

EMBED_DIMENSIONS = 1024
DEFAULT_TIMEOUT_MS = 30_000
MAX_ATTEMPTS = 3
FIRST_BACKOFF_S = 2.0
# Errors worth retrying: the provider is busy or slow. A bad key or a bad request is not retried.
RETRYABLE = (RateLimited, AiTimeout, ProviderError)
# Errors that another key can fix. Waiting does not help a 402, and a 429 on a free key
# usually means that key's minute/day quota is spent: both are answered by rotating.
OUT_OF_QUOTA = (QuotaExhausted, RateLimited)

TASK_TYPES = {"document": "RETRIEVAL_DOCUMENT", "query": "RETRIEVAL_QUERY"}


def embed_api_keys() -> list[str]:
    """Every free embedding key, in order: GEMINI_EMBED_API_KEY, then _2, _3, ... until one is missing.

    Ahmed keeps several free keys so a busy day does not stop on one key's quota (02-11). They are
    all the same model (rule 1); only the quota differs. Empty list = none set, and make_client
    falls back to GEMINI_API_KEY, which is what local and CI do with a single key."""
    keys = []
    first = os.environ.get("GEMINI_EMBED_API_KEY")
    if first:
        keys.append(first)
        for n in range(2, 100):  # contiguous: a gap ends the list, so a typo cannot hide a key
            value = os.environ.get(f"GEMINI_EMBED_API_KEY_{n}")
            if not value:
                break
            keys.append(value)
    return keys


def embed_api_key() -> str | None:
    """The first embedding key, or None. Kept for callers that only want one."""
    keys = embed_api_keys()
    return keys[0] if keys else None


# Which key to start from. Module-level on purpose: once a key is spent it stays spent for a
# while, so the next profile should not pay a wasted call to rediscover that every time.
_key_cursor = 0


def _reset_key_cursor() -> None:
    """Tests only: forget which key we were using."""
    global _key_cursor
    _key_cursor = 0


def model_name() -> str:
    return os.environ.get("GEMINI_EMBED_MODEL", "gemini-embedding-001")


# ---------------------------------------------------------------------------
# Profile text
# ---------------------------------------------------------------------------


def _join(*parts: str | None, sep: str = " ") -> str:
    return sep.join(p for p in parts if p)


def build_profile_text(profile: CandidateProfile) -> str:
    """Combines headline, summary, skills, experience, projects and education into one text."""
    lines: list[str] = []
    basics = profile.basics
    lines += [basics.headline or "", basics.summary or ""]

    if profile.skills:
        lines.append("Skills: " + ", ".join(s.name for s in profile.skills))
    for e in profile.experience:
        tech = f"Technologies: {', '.join(e.technologies)}." if e.technologies else None
        lines.append(_join(f"Experience ({e.type}): {e.position}.", e.description, tech))
    for p in profile.projects:
        tech = f"Technologies: {', '.join(p.technologies)}." if p.technologies else None
        lines.append(_join(f"Project: {p.name}.", p.description, tech))
    for ed in profile.education:
        lines.append("Education: " + _join(ed.degree, ed.field, ed.institution, sep=", ") + ".")
    if profile.certifications:
        lines.append("Certifications: " + ", ".join(c.name for c in profile.certifications))

    return "\n".join(line for line in lines if line.strip())


# ---------------------------------------------------------------------------
# Embedding call
# ---------------------------------------------------------------------------


@dataclass
class EmbedResult:
    vector: list[float]
    model: str
    attempts: int
    duration_ms: int


def _normalise(values: list[float]) -> list[float]:
    # Gemini only returns unit-length vectors at full size; shorter ones must be normalised for cosine search.
    norm = math.sqrt(sum(v * v for v in values))
    return [v / norm for v in values] if norm else values


def _embed_once(client: genai.Client, model: str, text: str, task: str, timeout_ms: int) -> list[float]:
    started = time.perf_counter()
    error: str | None = None
    status: int | None = None
    try:
        try:
            response = client.models.embed_content(
                model=model,
                contents=text,
                config=types.EmbedContentConfig(
                    task_type=TASK_TYPES[task],
                    output_dimensionality=EMBED_DIMENSIONS,
                    http_options=types.HttpOptions(timeout=timeout_ms),
                ),
            )
        # "from None": the SDK's error message quotes the response body, which we never keep.
        except errors.APIError as e:
            if e.code == 429:
                raise RateLimited("Gemini embedding rate limit reached (HTTP 429)", retry_after=_retry_after(e)) from None
            if e.code == 402:
                raise QuotaExhausted("Gemini embedding key is out of credit (HTTP 402)") from None
            if e.code is not None and e.code < 500:
                raise ExtractionFailed(f"Gemini embedding failed with HTTP {e.code}", status=e.code) from None
            raise ProviderError(f"Gemini embedding failed with HTTP {e.code}", status=e.code) from None
        except httpx.TimeoutException:
            raise AiTimeout("Gemini embedding timed out") from None
        except httpx.HTTPError:
            raise ProviderError("Network error calling Gemini embedding") from None

        values = list(response.embeddings[0].values or []) if response.embeddings else []
        if len(values) != EMBED_DIMENSIONS:
            raise InvalidOutput(f"Expected {EMBED_DIMENSIONS} numbers, got {len(values)}")
        return _normalise(values)
    except ExtractionFailed as e:
        error, status = e.code, e.status
        raise
    finally:
        log.info(
            json.dumps(
                {
                    "event": "ai_call",
                    "provider": "gemini",
                    "step": "embed",
                    "model": model,
                    "duration_ms": round((time.perf_counter() - started) * 1000),
                    "ok": error is None,
                    "error": error,
                    "status": status,
                }
            )
        )


def embed(
    text: str,
    *,
    task: Literal["document", "query"] = "document",
    client: genai.Client | None = None,
    timeout_ms: int = DEFAULT_TIMEOUT_MS,
    sleep: Callable[[float], None] = time.sleep,
) -> EmbedResult:
    """Embeds one text. Raises an ExtractionFailed if every attempt fails.

    With several free keys set (GEMINI_EMBED_API_KEY, _2, _3, ...) a key that is out of quota
    (402, or 429 on the free tier) is not waited on: the next key is tried straight away, and
    becomes the starting point for later calls (Ahmed, 02-11). Backoff is kept for a provider
    that is merely slow or broken, where another key would fail the same way.

    The embed job (S1-24) catches that error and re-queues the job later: the profile
    stays approved and is still found by text search meanwhile.
    """
    global _key_cursor

    if not text.strip():
        raise InvalidOutput("Nothing to embed: the profile text is empty")
    model = model_name()
    started = time.perf_counter()

    keys = [] if client is not None else embed_api_keys()
    if not keys:
        # One key: the caller gave a client, or only GEMINI_API_KEY is set (local, CI).
        # Nothing to rotate to, so a 402 here is final and is raised as it comes.
        one = client or make_client(embed_api_key())
        return _embed_with_backoff(one, model, text, task, timeout_ms, sleep, started)

    clients: dict[int, genai.Client] = {}
    calls = 0
    last: ExtractionFailed | None = None

    for round_no in range(MAX_ATTEMPTS):
        for _ in range(len(keys)):  # one lap over the keys at most
            index = _key_cursor % len(keys)
            if index not in clients:
                clients[index] = make_client(keys[index])
            calls += 1
            try:
                vector = _embed_once(clients[index], model, text, task, timeout_ms)
            except OUT_OF_QUOTA as e:
                # This key is spent. Pass to the next one and keep it as the starting point,
                # so the next profile does not pay a call to rediscover the same dead key.
                last = e
                _key_cursor = (index + 1) % len(keys)
                continue
            except RETRYABLE as e:
                # Slow or broken provider: another key would fail the same way. Back off instead.
                last = e
                break
            _key_cursor = index
            return EmbedResult(vector, model, calls, round((time.perf_counter() - started) * 1000))

        if round_no == MAX_ATTEMPTS - 1:
            raise last if last else AssertionError("unreachable")
        wait = FIRST_BACKOFF_S * 2 ** round_no
        if isinstance(last, RateLimited) and last.retry_after:
            wait = max(wait, last.retry_after)
        sleep(wait)
    raise AssertionError("unreachable")


def _embed_with_backoff(
    client: genai.Client,
    model: str,
    text: str,
    task: str,
    timeout_ms: int,
    sleep: Callable[[float], None],
    started: float,
) -> EmbedResult:
    """The single-key path: retry the same key with backoff while the provider is busy."""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            vector = _embed_once(client, model, text, task, timeout_ms)
            return EmbedResult(vector, model, attempt, round((time.perf_counter() - started) * 1000))
        except RETRYABLE as e:
            if attempt == MAX_ATTEMPTS:
                raise
            wait = FIRST_BACKOFF_S * 2 ** (attempt - 1)
            if isinstance(e, RateLimited) and e.retry_after:
                wait = max(wait, e.retry_after)
            sleep(wait)
    raise AssertionError("unreachable")
