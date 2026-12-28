/*
This file is part of the Notesnook project (https://notesnook.com/)

Copyright (C) 2023 Streetwriters (Private) Limited

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/
import { expect, test } from "vitest";
import { Evernote } from "../src/providers/evernote";
import type { ProviderSettings } from "../src/providers/provider";
import type { Note } from "../src/models/note";
import { File } from "../src/utils/file";
import { hasher } from "./utils";

async function importNotes(...attributes: string[]) {
  const xml = attributes.map(
    (attrs) =>
      `<note><title>Call</title><note-attributes>${attrs}</note-attributes></note>`
  );
  const data = new Blob([`<en-export>${xml.join("")}</en-export>`]);
  const file = new File({ name: "reminders.enex", data, size: data.size });
  const notes: Note[] = [];
  const settings = { hasher } as ProviderSettings;
  for await (const message of new Evernote().process(file, settings)) {
    if (message.type === "note") notes.push(message.note);
  }
  expect(notes).toHaveLength(attributes.length);
  return notes;
}

const time = "<reminder-time>20270209T080000Z</reminder-time>";
const order = "<reminder-order>1617950915237</reminder-order>";
const done = "<reminder-done-time>20270209T090000Z</reminder-done-time>";

test("keeps one-time reminders in UTC, including past dates", async () => {
  const [first, second] = await importNotes(
    time + order,
    "<reminder-time>20200101T000000Z</reminder-time>"
  );
  expect(first.reminder).toEqual({
    title: "Call",
    date: Date.UTC(2027, 1, 9, 8),
    mode: "once"
  });
  expect(second.reminder?.date).toBe(Date.UTC(2020, 0, 1));
});

test("skips completed, unscheduled and invalid reminders", async () => {
  const notes = await importNotes(
    done + time,
    time + done,
    order,
    "",
    "<reminder-time>invalid</reminder-time>",
    "<reminder-time>20270230T080000Z</reminder-time>"
  );
  for (const note of notes) expect(note.reminder).toBeUndefined();
});
