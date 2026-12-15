# Supplier invoice recognition

## Problem and audience
The owner orders products on the Bath & Body Works site (through an intermediary in the USA). The order confirmation comes by e-mail: 15–30 lines, each with the scent name, the product type, the Item No, the quantity and the line sum in dollars (already after discounts). Now the owner types every line into a receipt by hand: finds the product, converts dollars to hryvnias by the rate, adds its share of the delivery. It takes long, and it is easy to make a mistake in the purchase price.

## Goals / Out of scope
- Goal: the owner uploads screenshots of the e-mail (or a PDF), and the CRM fills the receipt with lines that have the right products, quantity and purchase price in hryvnias including the delivery. The owner checks and saves the draft; posting stays as now.
- Goal: the CRM remembers which product matches an Item No of this supplier and how the owner translates a product type, so that next time everything is filled in by itself.
- Out of scope:
  - an automatic National Bank rate (the owner types the rate);
  - changing retail prices (they stay as they are; a new one can be typed in the line by hand, as now);
  - storing the invoice file (neither in the CRM nor in Gemini);
  - access for a seller and MCP;
  - order discounts and tax: the CRM only warns about them (AC-11), it cannot spread them over the lines;
  - handwritten invoices and invoices of other formats are not guaranteed (they may be recognised, but the criteria are written for the Bath & Body Works e-mail);
  - automatic posting of a receipt.

## User stories
- As the owner, I upload several screenshots of the order e-mail, so that I do not type receipt lines by hand.
- As the owner, I give the dollar rate and the delivery in dollars, so that the purchase price in hryvnias includes the delivery at once.
- As the owner, I confirm or correct the suggested products, so that a wrong product does not get into the receipt.
- As the owner, I create a missing product right from the invoice line, so that I do not go to the products screen.

## Terms
- **Invoice line** — what was recognised: the scent name, the product type in English, the Item No, the quantity, the line sum in dollars; any field may be unread. A quantity that is not an integer from 1 counts as unread.
- **Invoice header** — the order number, the seller's brand (for example, "Bath & Body Works" from the logo), the product subtotal, the tax and the order discount; any field may be unread.
- **Image** — one image file or one PDF page.
- **Line total** — the sum in dollars of all invoice lines whose sum was read (after removing duplicates, AC-8).
- **Match memory** — pairs "supplier + Item No → product".
- **Translation memory** — pairs "product type in English → type in Ukrainian" (for example, "PocketBac Hand Sanitizer → Антисептик"), shared by all suppliers.

## Acceptance criteria

### Start
- AC-1. Given the owner opened a new receipt or a saved draft without any lines. When they look at the form. Then they see the "Recognise invoice" button. If the receipt has at least one line or is posted, there is no button. If the owner removed all lines, the button appears again.
- AC-2. Given a request to the recognition route from a seller or with the MCP token. When it arrives. Then the API answers 403, and nothing is sent to Gemini. (The receipts screen is not available to a seller anyway.)
- AC-3. Given the "Recognise invoice" window. When the owner opened it. Then they see the fields: supplier (required, only active suppliers), the dollar rate in hryvnias (required), delivery in dollars (optional, 0 by default), files. The supplier is filled in from the receipt form if one is already chosen there. After a successful recognition the supplier from the window becomes the supplier of the receipt; the owner can change it in the form before saving.
- AC-4. Given no supplier is chosen in the window, or the rate is empty, zero, negative, above 1000 or has more than 4 decimals, or the delivery is negative or has more than 2 decimals. When the owner presses "Recognise". Then no request is sent, and the field has an explanation of what is wrong. The rate and the delivery are accepted with a comma or a dot: "41,50" and "41.5" are the same.
- AC-5. Given the owner chooses files. When there is one that is not JPEG, PNG, WebP, HEIC or PDF, or there are more than 10 files, or a PDF together with images or several PDFs, or the total size is above 10 MB. Then no request is sent, and "Up to 10 images or one PDF, 10 MB in total" is shown.
- AC-6. Given the owner pressed "Cancel" or closed the window, also while recognition is still running. When the window closed. Then the API request is cancelled, the response is ignored if it comes later, the receipt form has not changed, nothing has changed in the database.

### Recognition
- AC-7. Given 4 screenshots of a Bath & Body Works e-mail with 16 products, some of which are visible on two screenshots. When the owner presses "Recognise". Then in no more than 90 s the receipt gets 16 lines.
- AC-8. Given the same lines appear on several images. When the server processes the Gemini response. Then as many of each such line stay as there are on the image where it appears most often. Examples: line X once on image 1 and once on image 2 → 1 line; X twice on image 1 and twice on image 2 → 2; X twice on image 1 and once on image 2 → 2. The same lines are lines with the same Item No, quantity and sum; for lines without an Item No — with the same scent name, type, quantity and sum. Lines with the same Item No but another quantity or sum are different lines.
- AC-9. Given the line total is $88.35, and the invoice shows a product subtotal ("Merchandise Subtotal") of $88.35. When recognition finished. Then there is no warning. If the subtotal is $88.35 and the line total is $84.17, "Line total $84.17 does not match the invoice subtotal $88.35. A screenshot may be missing" is shown, and the lines go into the receipt anyway. If the subtotal is not visible, there is no such warning.
- AC-10. Given an order number is visible on the images. When recognition finished. Then the field "Supplier invoice number" is filled with this number if it was empty. The field "Comment", if empty, is filled like this: "Recognised: rate 41,50, delivery $20.00". The rate is written with a comma and with the decimals the owner typed, but not fewer than two ("41,5" → "41,50", "41,5375" → "41,5375"); the delivery — with a dot and two decimals ("$0.00" if there is no delivery).
- AC-11. Given the invoice totals show a non-zero tax ("Sales Tax") or an order discount. When recognition finished. Then "The invoice has tax $3.20 and an order discount $10.00. They are not included in the purchase price" is shown (only what is there is mentioned: "The invoice has tax $3.20. …" or "The invoice has an order discount $10.00. …"), and the lines go into the receipt as they would without them.
- AC-12. Given images without any product (for example, a photo of a cat). When the owner presses "Recognise". Then the receipt does not change, "No products found in the images" is shown, and the window stays open with the files already chosen.
- AC-13. Given the quantity in a line could not be read (including a read 0, negative or fractional number). When the line went into the receipt. Then its quantity and purchase price fields are empty, and the line itself takes part in spreading the delivery if its sum was read. Given the line sum could not be read. Then the purchase price is empty, and the line does not take part in spreading the delivery (AC-14). In both cases saving the receipt shows the existing hint "Enter the quantity for …" or "Enter the purchase price for …".

### Purchase price
- AC-14. Given the line total is $88.35, the delivery is $20.00, the rate is 41.50, the line is "Leather Stitched, Qty 3, $15.73". When recognition finished. Then the server calculates in `Decimal` without intermediate rounding: the line's share of the delivery = $20.00 × 15.73 / 88.35; the purchase price per piece = ($15.73 + the delivery share) × 41.50 / 3, and only this result is rounded to a kopeck, half up: 266.86 UAH. For the line "Mahogany Teakwood, Qty 5, $4.01" — 40.82 UAH. The delivery is divided by the line total, so it is spread in full even if the line total does not match the invoice subtotal. If the line total is $0.00 and the delivery is above zero, the delivery is not spread, the prices are calculated without it, and "Delivery $20.00 is not distributed: no lines with a sum" is shown.
- AC-15. Given the same invoice without delivery (delivery $0). When recognition finished. Then the purchase price of "Leather Stitched" = 15.73 × 41.50 / 3 = 217.60 UAH, "Mahogany Teakwood" = 4.01 × 41.50 / 5 = 33.28 UAH.
- AC-16. Given an invoice line of $0.00 (a gift), delivery $20.00. When recognition finished. Then its share of the delivery is $0, the purchase price is 0.00 UAH, and a receipt with such a line can be saved.
- AC-17. Given after rounding the receipt total (price × quantity over all lines) is 4496.65 UAH, and (line total + spread delivery) × rate = (88.35 + 20.00) × 41.50 = 4496.525, rounded to a kopeck half up — 4496.53 UAH. When recognition finished. Then "Difference from the invoice due to rounding: 0.12 UAH" is shown below the table (with a minus sign if the receipt total is smaller). If the delivery was not spread (AC-14), it does not count in the comparison. The difference is calculated in whole kopecks and only when every line has a quantity and a price; otherwise the row is absent. If the difference is 0.00 UAH, the row is absent. After merging lines (AC-18) the difference is recalculated. The row disappears for good as soon as the owner changes the quantity or the price of any line by hand, adds or removes a line.
- AC-18. Given two invoice lines point to the same catalog product (5 pcs at 40.82 UAH and 3 pcs at 42.10 UAH). When the second of them got this product (from memory, by confirming, choosing or creating). Then one line stays in the receipt: 8 pcs, the purchase price is the weighted average calculated in whole kopecks and rounded half up: (5 × 4082 + 3 × 4210) / 8 = 4130 kopecks = 41.30 UAH. This line remembers both Item No. If at least one of the lines has no quantity, the quantity of the merged line is empty; if at least one has no quantity or price, the price is empty. The new retail price of the merged line is the one from the line that already had this product, and if it is empty there — from the second line.
- AC-19. Given a line is recognised. When it went into the receipt. Then the new retail price field is empty, that is, the product's retail price will not change (as now, when the field is empty).

### Matching with products
- AC-20. Given it is stored for the supplier "Bath & Body Works" that Item No 028004921 is the active product "Антисептик Mahogany Teakwood". When a line with this Item No is recognised. Then the product is filled in automatically, the line is marked "From memory", no confirmation is needed. If the remembered product is archived, the memory is not used, and the line goes the AC-21…AC-23 way.
- AC-21. Given there is no memory for the Item No, and exactly one active product has a name that contains the scent name from the invoice and the product type in Ukrainian (ignoring case and extra spaces) (for "Mahogany Teakwood / PocketBac Hand Sanitizer" and the translation "Антисептик" — "Антисептик Mahogany Teakwood"). When the line is recognised. Then this product is suggested, the line is marked "Check". The owner confirms it with one press or chooses another product by search.
- AC-22. Given there is no memory, and the AC-21 rule found several products. When the line is recognised. Then nothing is filled in, the line is marked "Check", and the found products are shown as options to choose from.
- AC-23. Given there is no memory, and the AC-21 rule found nothing, or the scent name or the type was not read in the line (then the AC-21 search is not run). When the line is recognised. Then the line is marked "Not found", and the name from the invoice is shown ("Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921"). The owner can choose a product by search, create a new one or remove the line.
- AC-24. Given a product type from the invoice. When the CRM searches for a product (AC-21) or fills the new product form (AC-25). Then the type translation comes from the translation memory; if it is not there — the one Gemini suggested in its recognition response.
- AC-25. Given a "Not found" line. When the owner presses "Create product". Then the existing new product form opens with filled-in values: the name — the type in Ukrainian and the scent name without translation ("Антисептик Mahogany Teakwood"), or only the one that was read; the brand — the seller's brand from the invoice header without translation ("Bath & Body Works"), empty if not read; the purchase price — the price from the line. The owner fills in the other fields. After the product is saved, this line (not a new one) gets the product and keeps its quantity and price. If this product is already in another receipt line, the lines are merged by AC-18.
- AC-26. Given the owner creates a product from a line (for example, changed the type in the name: "Санітайзер Mahogany Teakwood" instead of the suggested "Антисептик Mahogany Teakwood", or left the suggested one). When the product is saved. Then, if the name ends with the scent name from the invoice (ignoring case) and there is text before it, the CRM stores "PocketBac Hand Sanitizer → Санітайзер" in the translation memory (everything before the scent name, without extra spaces), replacing the previous translation. If the name does not end with the scent name, there is nothing before it, or the scent name or the type was not read in the line, the translation memory does not change.
- AC-27. Given the receipt has at least one "Check" or "Not found" line. When the owner presses "Save draft". Then the receipt is not saved, 'Confirm the products in the lines marked "Check" and "Not found"' is shown.
- AC-28. Given the owner confirmed the products and saved the receipt. When saving succeeded. Then in the same transaction as the receipt, for every Item No of every line (after merging by AC-18 — for both) the pair "the receipt's supplier at the moment of saving + Item No → the line's product" is remembered. If the receipt has no supplier, the memory is not written. If the pair already had another product, the new one is remembered. Lines without an Item No remember nothing. If the transaction failed, neither the receipt nor the memory is saved, and the existing saving error message is shown.
- AC-29. Given the owner recognised an invoice, but closed the receipt without saving. When they recognise the same invoice next time. Then the match memory has not changed.

### Errors and limits
- AC-30. Given the Gemini key is not set or is wrong. When the owner presses "Recognise". Then the receipt does not change, the same message about the key is shown as in report questions, and the window stays open with the files already chosen.
- AC-31. Given Gemini did not answer in 90 s (with all attempts together, including the fallback model), answered 429 or 5xx on both models, returned a response that could not be parsed, or rejected the request for another reason (400 for a file, a PDF with a password and so on). When the owner presses "Recognise". Then the receipt does not change, "Gemini is overloaded, try again in a minute" (429, 5xx, timeout) or "Could not recognise the invoice, please try again" (the other cases) is shown, and the window stays open with the files already chosen.
- AC-32. Given recognition is running. When the owner looks at the window. Then the "Recognise" button is disabled and shows that processing is going on; it cannot be pressed again.

### Data and privacy
- AC-33. Given the screenshot has the recipient's name and address ("Ship To", "Bill To"). When recognition finished. Then neither the name nor the address is returned in the API response, stored in the database, written to the log or sent to GlitchTip.
- AC-34. Given recognition finished with success or an error. When the server is checked. Then the invoice files are not stored anywhere (neither on disk nor in the database), and the request to Gemini was sent with storing turned off on Google's side.
- AC-35. Given recognition finished. When the database is checked before "Save draft" is pressed in the receipt. Then nothing has changed in the database. Records appear only after "Save draft" (the receipt and the match memory) or "Create product" (the product itself and, by AC-26, the translation memory).

## Non-functional requirements
- Rights: only the owner (`OWNER`); the route is not available to a seller and the MCP token (AC-2).
- Money: the rate conversion and spreading the delivery are calculated on the server in `Decimal`, without float; sums in JSON are strings. The browser calculates only merging lines (AC-18) and the rounding difference (AC-17), and both in whole kopecks.
- The recognition timeout is 90 s for all attempts together (less than the 120 s that nginx waits for a response).
- Files up to 10 MB in total: after base64 it is about 13.5 MB, which fits both the nginx limit of 20 MB and (according to the documentation) the Gemini limit for data in the request itself; the Files API is not used, because Google stores the files sent through it. Check the Gemini limit on a live request early. The larger request body limit applies only to the recognition route.
- Recognition errors contain no invoice text, product names or recipient data.
- The first case when an AI result leads to a DB write: a write is possible only by an explicit action of the owner in the UI ("Save draft", "Create product").

## Open questions
- None.

## Handoff
35 criteria (AC-1…AC-35). No open questions. New tables for the match memory and the translation memory (a migration) and the new purchase price calculation are for /design. Recognition with the real Gemini on the samples from `invoice/` must be checked early, in a separate live-check task (the rule from the error-tracking retro).
