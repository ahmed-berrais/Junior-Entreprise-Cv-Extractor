// Own build (02-11) · Receptionists log in with their email and the access code the admin sent.
import { spaceLogin } from "@/lib/space-login";
export async function POST(request: Request) { return spaceLogin(request, "receptionist"); }
