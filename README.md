# Backpack Sourcing Model: China, Vietnam or India?

Which country should a US company buy backpacks from, and what tariff change would alter the answer?

This project compares the full cost of one backpack from three countries (quote, shipping, tariff and customs fees). It uses US government import data covering 152 million backpacks, an Excel model, and an interactive dashboard.

![Dashboard](dashboard.png)

## What it found (tariffs checked December 28, 2026)

- The same $10 backpack costs $16.59 from China, $14.09 from Vietnam and $13.84 from India.
- Against a $10 China quote, Vietnam can charge up to $11.91 and India up to $12.15 before China is cheaper.
- China wins again only if its total tariff falls from 55.1% to below 27.6%.
- Some Chinese backpacks skip a 25% tariff because of their size. For those, China costs the same as Vietnam. The exemption ends January 9, 2027, unless extended.
- India shipped only about 2% of these three countries' backpacks in 2026, so its capacity needs checking.

## Files

- `Backpack_Sourcing_Model.xlsx`: the cost model, with inputs you can change
- `dataweb_monthly.xlsx`: the original export from USITC DataWeb
- `build_data.py`: turns that export into `imports.csv`
- `index.html`, `style.css`, `dashboard.js`: the dashboard

## Limits

- The $10 quotes, $1.03 shipping, $2,500 setup cost and 5,000-bag order are examples, not real supplier figures.
- The import code mixes cheap and expensive bags, so average prices can't be compared between countries.
- Quality, delivery time, broker fees and US trucking are not included.
- Tariffs change often. Confirm with a customs broker before a real order.

## Run it

Dashboard: run `python -m http.server`, then open http://localhost:8000.

Data: `pip install -r requirements.txt`, then `python build_data.py`.

## Credits

Data: USITC DataWeb, code 4202.92.31.20, January 2025 to October 2026. Tariff rules: Federal Register 91 FR 47318, 91 FR 48398 and 91 FR 72610. Independent portfolio project, not affiliated with any company, brand or agency shown.

Photos, for illustration: [backpack wall](https://commons.wikimedia.org/wiki/File:Backpacks_in_Quebec.jpg) by Wilfredo Rodríguez ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), cropped); [port](https://commons.wikimedia.org/wiki/File:Cranes_at_the_Port_of_Halifax_(Nova_Scotia).jpg) by Quintin Soloviev ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), cropped); [daypacks](https://commons.wikimedia.org/wiki/File:Fj%C3%A4llr%C3%A4ven_backpacks_for_sale.jpg) by Mattes ([CC BY 2.0 DE](https://creativecommons.org/licenses/by/2.0/de/deed.en), cropped). Map: Natural Earth, through world-atlas. Charts: D3 and TopoJSON (ISC license). Fonts: Bricolage Grotesque and Figtree (SIL Open Font License).
