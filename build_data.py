"""Turn the USITC DataWeb export into the small table the dashboard reads."""
import pandas as pd

MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]
SHEETS = {"Customs Value": "goods_value", "CIF Import Value": "value_with_shipping",
          "Calculated Duties": "tariff_paid", "First Unit of Quantity": "backpacks"}

parts = []
for sheet, name in SHEETS.items():
    wide = pd.read_excel("dataweb_monthly.xlsx", sheet_name=sheet, header=2)
    wide = wide[wide["Country"].isin(["China", "Vietnam", "India"])]
    tidy = wide.melt(["Country", "Year"], MONTHS, "month_name", name)
    tidy["month"] = [f"{int(y)}-{MONTHS.index(m) + 1:02d}" for y, m in zip(tidy["Year"], tidy["month_name"])]
    parts.append(tidy.set_index(["month", "Country"])[name].astype(float))

table = pd.concat(parts, axis=1)
table = table[table["backpacks"] > 0]          # months not published yet come back as zero
table = table.astype("int64").sort_index().rename_axis(["month", "country"])
table.to_csv("imports.csv")
print(len(table), "rows,", f"{table['backpacks'].sum():,}", "backpacks")
