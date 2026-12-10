import { describe, expect, it } from "vitest";
import { guestCounts, parseGuestLines } from "@/lib/guests";

describe("guests", () => {
  it("counts heads by party size and leaves declined out of the expected total", () => {
    expect(guestCounts([
      { rsvp: "attending", party_size: 3, checked_in_at: "2026-12-20T18:00:00Z" },
      { rsvp: "maybe", party_size: 2, checked_in_at: null },
      { rsvp: "declined", party_size: 4, checked_in_at: null },
      { rsvp: "invited", party_size: 1, checked_in_at: null },
    ])).toEqual({ invited: 1, attending: 3, maybe: 2, declined: 4, arrived: 3, total: 6 });
  });
  it("parses pasted guest lines", () => {
    expect(parseGuestLines("Asha Rao, 98100 00000, Bride's family, 3\n\n  Vikram  \nBad size,,, 99")).toEqual([
      { full_name: "Asha Rao", phone: "98100 00000", guest_group: "Bride's family", party_size: 3 },
      { full_name: "Vikram", phone: null, guest_group: null, party_size: 1 },
      { full_name: "Bad size", phone: null, guest_group: null, party_size: 1 },
    ]);
  });
});
