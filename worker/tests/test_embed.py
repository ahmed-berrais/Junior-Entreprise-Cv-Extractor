"""
Tests for profile embeddings with a fake Gemini API: the real google-genai
client talks to an in-memory HTTP transport instead of the internet.
"""
import json
import logging
import math

import httpx
import pytest
from google import genai
from google.genai import types

from cv_worker.ai.embed import EMBED_DIMENSIONS, build_profile_text, embed
from cv_worker.ai.embed import MAX_ATTEMPTS as MAX_ROUNDS
from cv_worker.ai.errors import ExtractionFailed, ProviderError, RateLimited
from cv_worker.example_profile import EXAMPLE_PROFILE
from cv_worker.schema import CandidateProfile

PROFILE = CandidateProfile.model_validate(EXAMPLE_PROFILE)


def embedding_ok(size=EMBED_DIMENSIONS):
    return httpx.Response(200, json={"embeddings": [{"values": [3.0, 4.0] + [0.0] * (size - 2)}]})


def gemini_error(code, details=None):
    return httpx.Response(code, json={"error": {"code": code, "message": "error", "status": "X", "details": details or []}})


class FakeGemini:
    """Answers the embedding endpoint with the given functions, one per call, and records the requests."""

    def __init__(self, *handlers):
        self.handlers = list(handlers)
        self.requests = []
        transport = httpx.MockTransport(self.handle)
        self.client = genai.Client(
            api_key="test-key", http_options=types.HttpOptions(httpx_client=httpx.Client(transport=transport))
        )

    def handle(self, request):
        self.requests.append((request.url.path, json.loads(request.content)))
        assert "embedContent" in request.url.path or "batchEmbedContents" in request.url.path
        return self.handlers.pop(0)(request)


def run(fake, text="Python developer", **kwargs):
    waits = []
    result = embed(text, client=fake.client, sleep=waits.append, **kwargs)
    return result, waits


def request_config(fake):
    body = fake.requests[0][1]
    return body["requests"][0] if "requests" in body else body


# ---------------------------------------------------------------------------
# Profile text
# ---------------------------------------------------------------------------


def test_profile_text_covers_what_the_candidate_does():
    text = build_profile_text(PROFILE)
    for part in ("Skills:", "Experience (", "Project:", "Education:"):
        assert part in text
    for skill in PROFILE.skills:
        assert skill.name in text
    for experience in PROFILE.experience:
        assert experience.position in text


def test_profile_text_leaves_out_name_and_contact_details():
    text = build_profile_text(PROFILE)
    basics = PROFILE.basics
    for private in (basics.name, basics.email, basics.phone):
        assert private and private not in text


def test_an_empty_profile_gives_an_empty_text():
    empty = CandidateProfile.model_validate(
        {
            "basics": {k: None for k in ("name", "email", "phone", "city", "country", "headline", "summary")} | {"links": []},
            "availability": None,
            **{k: [] for k in ("education", "experience", "projects", "skills", "languages", "certifications")},
            "classification": {"domain": "other", "seniority": "student", "years_experience": 0},
            "looking_for": None,
        }
    )
    assert build_profile_text(empty) == ""


# ---------------------------------------------------------------------------
# Embedding call
# ---------------------------------------------------------------------------


def test_returns_a_normalised_vector_of_1024_numbers():
    fake = FakeGemini(lambda r: embedding_ok())
    result, waits = run(fake)

    assert len(result.vector) == 1024
    assert math.isclose(math.sqrt(sum(v * v for v in result.vector)), 1.0)
    assert result.vector[:2] == [0.6, 0.8]
    assert (result.model, result.attempts, waits) == ("gemini-embedding-001", 1, [])
    assert "gemini-embedding-001" in fake.requests[0][0]


@pytest.mark.parametrize("task, task_type", [("document", "RETRIEVAL_DOCUMENT"), ("query", "RETRIEVAL_QUERY")])
def test_asks_for_1024_numbers_and_the_right_task(task, task_type):
    fake = FakeGemini(lambda r: embedding_ok())
    run(fake, task=task)
    config = request_config(fake)
    assert config["outputDimensionality"] == 1024
    assert config["taskType"] == task_type


def test_retries_with_backoff_when_gemini_is_busy():
    fake = FakeGemini(lambda r: gemini_error(503), lambda r: gemini_error(503), lambda r: embedding_ok())
    result, waits = run(fake)
    assert result.attempts == 3
    assert waits == [2.0, 4.0]


def test_waits_as_long_as_gemini_asks_on_429():
    retry = [{"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "30s"}]
    fake = FakeGemini(lambda r: gemini_error(429, retry), lambda r: embedding_ok())
    result, waits = run(fake)
    assert (result.attempts, waits) == (2, [30.0])


def test_gives_up_after_three_attempts_so_the_job_can_be_requeued():
    fake = FakeGemini(*[lambda r: gemini_error(503)] * 3)
    with pytest.raises(ProviderError):
        run(fake)
    assert len(fake.requests) == 3


def test_a_bad_key_is_not_retried():
    fake = FakeGemini(lambda r: gemini_error(400))
    with pytest.raises(ExtractionFailed) as error:
        run(fake)
    assert not isinstance(error.value, (ProviderError, RateLimited))
    assert len(fake.requests) == 1


def test_a_vector_of_the_wrong_size_is_rejected():
    fake = FakeGemini(lambda r: embedding_ok(size=768))
    with pytest.raises(ExtractionFailed, match="Expected 1024 numbers, got 768"):
        run(fake)


def test_empty_text_is_rejected_without_calling_the_api():
    fake = FakeGemini()
    with pytest.raises(ExtractionFailed):
        run(fake, text="  ")
    assert fake.requests == []


def test_logs_the_call_never_the_text_or_the_vector(caplog):
    caplog.set_level(logging.INFO, logger="cv_worker.ai")
    run(FakeGemini(lambda r: embedding_ok()), text="Sarra knows Python")

    events = [json.loads(r.getMessage()) for r in caplog.records if r.name == "cv_worker.ai"]
    assert [(e["provider"], e["step"], e["ok"]) for e in events] == [("gemini", "embed", True)]
    for secret in ("Sarra", "0.6", "test-key"):
        assert secret not in caplog.text


def test_embeddings_use_their_own_key_when_set(monkeypatch):
    # Extraction on the paid key, embeddings on the free one (Ahmed, 02-11).
    from cv_worker.ai import embed as embed_mod
    monkeypatch.setenv("GEMINI_API_KEY", "paid-key")
    monkeypatch.setenv("GEMINI_EMBED_API_KEY", "free-key")
    assert embed_mod.embed_api_key() == "free-key"
    class AskedFor(Exception):
        pass

    def fake_make_client(key=None):
        raise AskedFor(key)

    monkeypatch.setattr(embed_mod, "make_client", fake_make_client)
    with pytest.raises(AskedFor) as asked:
        embed_mod.embed("hello", sleep=lambda _s: None)
    assert asked.value.args[0] == "free-key"


def test_one_key_setups_still_work(monkeypatch):
    from cv_worker.ai import embed as embed_mod
    monkeypatch.delenv("GEMINI_EMBED_API_KEY", raising=False)
    assert embed_mod.embed_api_key() is None  # make_client then falls back to GEMINI_API_KEY


# ---------------------------------------------------------------------------
# Several free keys: when one is out of quota, pass to the next (Ahmed, 02-11)
# ---------------------------------------------------------------------------


def set_keys(monkeypatch, how_many):
    """Sets GEMINI_EMBED_API_KEY, _2, ... and clears the one after, so the list really ends."""
    from cv_worker.ai import embed as embed_mod
    monkeypatch.setenv("GEMINI_EMBED_API_KEY", "key-1")
    for n in range(2, how_many + 1):
        monkeypatch.setenv(f"GEMINI_EMBED_API_KEY_{n}", f"key-{n}")
    monkeypatch.delenv(f"GEMINI_EMBED_API_KEY_{how_many + 1}", raising=False)
    embed_mod._reset_key_cursor()
    return embed_mod


def fakes_by_key(monkeypatch, embed_mod, handlers_per_key):
    """Gives each key its own FakeGemini, and records which keys were actually called."""
    used = []
    fakes = {key: FakeGemini(*handlers) for key, handlers in handlers_per_key.items()}

    def fake_make_client(key=None):
        used.append(key)
        return fakes[key].client

    monkeypatch.setattr(embed_mod, "make_client", fake_make_client)
    return used, fakes


def test_reads_every_key_in_order(monkeypatch):
    embed_mod = set_keys(monkeypatch, 3)
    assert embed_mod.embed_api_keys() == ["key-1", "key-2", "key-3"]


def test_a_gap_ends_the_key_list(monkeypatch):
    # _3 set but _2 missing: a typo must not silently hide a key, so the list stops at _1.
    embed_mod = set_keys(monkeypatch, 1)
    monkeypatch.setenv("GEMINI_EMBED_API_KEY_3", "key-3")
    assert embed_mod.embed_api_keys() == ["key-1"]


def test_out_of_credit_key_passes_to_the_next(monkeypatch):
    # 402: this key's credit is gone. Waiting cannot fix it; the next key can.
    embed_mod = set_keys(monkeypatch, 2)
    used, _ = fakes_by_key(monkeypatch, embed_mod, {
        "key-1": [lambda r: gemini_error(402)],
        "key-2": [lambda r: embedding_ok()],
    })
    waits = []
    result = embed_mod.embed("Python developer", sleep=waits.append)
    assert len(result.vector) == EMBED_DIMENSIONS
    assert used == ["key-1", "key-2"]
    assert waits == []  # no sleeping between keys: that is the whole point


def test_rate_limited_key_passes_to_the_next(monkeypatch):
    # 429 on a free key means that key's quota is spent for now. Same answer: next key.
    embed_mod = set_keys(monkeypatch, 2)
    used, _ = fakes_by_key(monkeypatch, embed_mod, {
        "key-1": [lambda r: gemini_error(429)],
        "key-2": [lambda r: embedding_ok()],
    })
    waits = []
    embed_mod.embed("Python developer", sleep=waits.append)
    assert used == ["key-1", "key-2"]
    assert waits == []


def test_the_working_key_is_kept_for_the_next_profile(monkeypatch):
    # The dead key must not be paid for again on every profile.
    embed_mod = set_keys(monkeypatch, 2)
    used, _ = fakes_by_key(monkeypatch, embed_mod, {
        "key-1": [lambda r: gemini_error(402)],
        "key-2": [lambda r: embedding_ok(), lambda r: embedding_ok()],
    })
    embed_mod.embed("first profile", sleep=lambda _s: None)
    embed_mod.embed("second profile", sleep=lambda _s: None)
    # The dead key is tried once, ever. The second profile starts straight at key-2.
    assert used.count("key-1") == 1
    assert used == ["key-1", "key-2", "key-2"]


def test_all_keys_out_of_quota_raises(monkeypatch):
    embed_mod = set_keys(monkeypatch, 2)
    dead = [lambda r: gemini_error(402) for _ in range(MAX_ROUNDS * 2)]
    fakes_by_key(monkeypatch, embed_mod, {"key-1": dead[:], "key-2": dead[:]})
    with pytest.raises(ExtractionFailed) as failed:
        embed_mod.embed("Python developer", sleep=lambda _s: None)
    assert failed.value.status == 402


def test_a_slow_provider_backs_off_instead_of_burning_keys(monkeypatch):
    # A timeout is not a quota problem: another key would time out too. Wait, do not rotate.
    embed_mod = set_keys(monkeypatch, 2)
    used, _ = fakes_by_key(monkeypatch, embed_mod, {
        "key-1": [lambda r: httpx.Response(503), lambda r: embedding_ok()],
        "key-2": [lambda r: embedding_ok()],
    })
    waits = []
    embed_mod.embed("Python developer", sleep=waits.append)
    assert used == ["key-1"]  # never rotated
    assert waits  # it waited instead


def test_an_embedding_key_never_turns_into_a_vertex_client(monkeypatch):
    # The VM sets GOOGLE_GENAI_USE_VERTEXAI=true for extraction. The SDK reads that variable on its
    # own, so a plain Client(api_key=...) became a Vertex client and every embedding got a 403.
    from cv_worker.ai.gemini import make_client
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "true")
    monkeypatch.setenv("GOOGLE_CLOUD_PROJECT", "some-project")
    assert make_client("free-key")._api_client.vertexai is False
    monkeypatch.setenv("GEMINI_API_KEY", "fallback-key")
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "false")
    assert make_client()._api_client.vertexai is False


def test_extraction_goes_to_vertex_global_when_switched_on(monkeypatch):
    from cv_worker.ai.gemini import make_client
    monkeypatch.setenv("GOOGLE_GENAI_USE_VERTEXAI", "true")
    monkeypatch.setenv("GOOGLE_CLOUD_PROJECT", "some-project")
    monkeypatch.delenv("GOOGLE_CLOUD_LOCATION", raising=False)
    client = make_client()
    assert client._api_client.vertexai is True
    assert client._api_client.location == "global"
