import test from "node:test";
import assert from "node:assert/strict";
import {verifiedTimestamp} from "../src/lib/source-verification-time.mjs";
const now=Date.parse("2026-12-01T00:00:00Z");
test("explicit REST and PostgreSQL timestamps represent the same UTC instant",()=>{
 const expected=Date.parse("2026-11-19T23:30:00.123Z");
 for(const raw of ["2026-11-19T23:30:00.123456Z","2026-11-20T02:30:00.123456+03:00","2026-11-20 02:30:00.123456+03"])assert.equal(verifiedTimestamp(raw,now),expected,raw);
 assert.equal(verifiedTimestamp("2024-02-29T00:00:00Z",now),Date.parse("2024-02-29T00:00:00Z"));
});
test("invalid calendar dates, overflow, missing zone, newline and future dates fail closed",()=>{
 for(const raw of [null,42,"2026-11-19","2026-11-19T10:00:00","2026-11-19T10:00:00+00","2026-11-19T24:00:00Z","2026-11-19T12:60:00Z","2026-11-19T12:00:60Z","2026-11-19T10:00:00+24:00","2026-02-29T10:00:00Z","2026-02-30T10:00:00Z","0000-01-01T00:00:00Z","2026-12-01T00:00:00.001Z","2026-11-19T10:00:00Z\n"])assert.equal(verifiedTimestamp(raw,now),null,String(raw));
 assert.equal(verifiedTimestamp("2026-12-01T00:00:00Z",now),now);
});
