import { createFileRoute } from "@tanstack/react-router";

import { VoiceDesk } from "~/features/voice/voice-desk";

export const Route = createFileRoute("/voz")({ component: VoiceDesk });
