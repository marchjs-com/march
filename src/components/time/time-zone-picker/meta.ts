import { defineMeta } from "../../meta.ts";

export default defineMeta({
  name: "TimeZonePicker",
  status: "experimental",
  category: "time",
  since: "0.4.0",
  summary: "Choose an IANA time zone: a Combobox of every Intl zone grouped by region, each row with city, country flag, current UTC offset and local time; search by city, country, abbreviation (CET, PST) or offset (\"+3\", \"GMT+3\"); a Detect button for the device's zone and recent picks on top. Zone arithmetic shared with TimeZoneConverter.",
  composedOf: ["Combobox", "IconButton"],
  behaviors: ["lazy search table (zone-search.ts)"],
});
