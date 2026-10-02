import { SetMetadata } from '@nestjs/common';

export const SKIP_ENVELOPE_METADATA = 'skipEnvelope';

/**
 * Opts an HTTP handler out of the global { data, meta } response
 * envelope. Use only for endpoints whose consumer parses the raw body
 * (e.g. payment gateway callbacks) — everything else must stay inside
 * the envelope. See docs/API_CONTRACT.md.
 */
export const SkipEnvelope = () => SetMetadata(SKIP_ENVELOPE_METADATA, true);
