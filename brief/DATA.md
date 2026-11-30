# Data contract for the brief

One JSON file (`BRIEF_DATA_FILE`) in the Control Center `Database` shape (`dashboard/src/data/types.ts`):
`settings, products, stockMovements, shipments, orders, expenses, partners, quotes, tasks`.
The artifact export shape (`{"orders": {"value": [...]}}`) is accepted too.

The voice bot writes these optional lists into the same file. Missing lists mean "nothing recorded yet", not an error.

| Key | Item | Written when the user says… |
|---|---|---|
| `hondosTransfers` | `{id, date, productId, qty}` | «Πήγα 5 φωτοχρωμικά στον Χοντό» (leaves the warehouse, goes on Hondos' shelf) |
| `hondosSales` | `{id, date, productId, qty}` | «Ο Χοντός πούλησε 3 ηλίου» (sell-through, lowers Hondos' shelf stock) |
| `reminders` | `{id, text, at: "YYYY-MM-DDTHH:MM", done}` | «Θύμισέ μου την Πέμπτη…» |
| `tasks` (Control Center) | `{id, title, due, done, doneAt?, priority, createdAt}` | «Πρέπει να στείλω logo στον Ahmed» |
| `followups` | `{id, contact, about, sentAt: "YYYY-MM-DD", repliedAt: null \| date, closed?}` | a message to a contact was copied/sent; set `repliedAt` when they answer |
| `events` | `{id, date, kind: payment\|delivery\|meeting\|other, text, amount?, done?}` | «Την Τρίτη πληρώνω τον ΦΠΑ 310 ευρώ», «Συνάντηση με Πλαίσιο στις 12/12» |
| `invoices` | `{id, partner, number, date, dueDate, amount, paid}` | «Έκοψα τιμολόγιο 1.290 στον Χοντό, πληρωμή σε 30 μέρες» |
| `updatedAt` | ISO timestamp | every write; the brief warns if the data is more than 36 hours old |

Product ids: W610 Sunglass `w610-black` (EAN 5214004098016), Clear anti-blue `w610-clear` (5214004098023),
Photochromic `w610-photochromic` (5214004098030). The brief finds them by EAN first.

Hondos is matched by partner name ("hondos" or "χοντ"). Orders to Hondos count as the **Χοντός** sales channel and
as stock on Hondos' shelf; if Hondos takes stock on consignment instead, record it in `hondosTransfers` (no revenue)
and record the sale as an order to Hondos when Hondos reports it.
