// What TimeZonePicker searches besides the city: the country of each time zone (the IANA zone.tab, by ISO 3166 code,
// with the old ids some engines still list) and the abbreviations people type (CET, EST, TRT…). Loaded on demand the
// first time the picker is used, so "Germany", "Almanya", "Brezilya" or "PST" find their zones (country names come from
// Intl.DisplayNames in the locale). Off the first screen: the picker works without it.
const ROWS = [
  "AD Europe/Andorra", "AE Asia/Dubai", "AF Asia/Kabul", "AG America/Antigua", "AI America/Anguilla", "AL Europe/Tirane",
  "AM Asia/Yerevan", "AO Africa/Luanda",
  "AR America/Argentina/Buenos_Aires America/Argentina/Cordoba America/Argentina/Salta America/Argentina/Jujuy America/Argentina/Tucuman America/Argentina/Catamarca America/Argentina/La_Rioja America/Argentina/San_Juan America/Argentina/Mendoza America/Argentina/San_Luis America/Argentina/Rio_Gallegos America/Argentina/Ushuaia America/Buenos_Aires America/Cordoba America/Catamarca America/Jujuy America/Mendoza",
  "AS Pacific/Pago_Pago", "AT Europe/Vienna",
  "AU Australia/Lord_Howe Australia/Hobart Australia/Melbourne Australia/Sydney Australia/Broken_Hill Australia/Brisbane Australia/Lindeman Australia/Adelaide Australia/Darwin Australia/Perth Australia/Eucla Antarctica/Macquarie",
  "AW America/Aruba", "AX Europe/Mariehamn", "AZ Asia/Baku", "BA Europe/Sarajevo", "BB America/Barbados", "BD Asia/Dhaka",
  "BE Europe/Brussels", "BF Africa/Ouagadougou", "BG Europe/Sofia", "BH Asia/Bahrain", "BI Africa/Bujumbura", "BJ Africa/Porto-Novo",
  "BL America/St_Barthelemy", "BM Atlantic/Bermuda", "BN Asia/Brunei", "BO America/La_Paz", "BQ America/Kralendijk",
  "BR America/Noronha America/Belem America/Fortaleza America/Recife America/Araguaina America/Maceio America/Bahia America/Sao_Paulo America/Campo_Grande America/Cuiaba America/Santarem America/Porto_Velho America/Boa_Vista America/Manaus America/Eirunepe America/Rio_Branco",
  "BS America/Nassau", "BT Asia/Thimphu", "BW Africa/Gaborone", "BY Europe/Minsk", "BZ America/Belize",
  "CA America/St_Johns America/Halifax America/Glace_Bay America/Moncton America/Goose_Bay America/Toronto America/Iqaluit America/Winnipeg America/Resolute America/Rankin_Inlet America/Regina America/Swift_Current America/Edmonton America/Cambridge_Bay America/Inuvik America/Dawson_Creek America/Fort_Nelson America/Whitehorse America/Dawson America/Vancouver America/Blanc-Sablon America/Atikokan America/Creston America/Coral_Harbour America/Nipigon America/Thunder_Bay America/Rainy_River America/Pangnirtung America/Yellowknife America/Montreal",
  "CC Indian/Cocos", "CD Africa/Kinshasa Africa/Lubumbashi", "CF Africa/Bangui", "CG Africa/Brazzaville", "CH Europe/Zurich",
  "CI Africa/Abidjan", "CK Pacific/Rarotonga", "CL America/Santiago America/Punta_Arenas Pacific/Easter", "CM Africa/Douala",
  "CN Asia/Shanghai Asia/Urumqi", "CO America/Bogota", "CR America/Costa_Rica", "CU America/Havana", "CV Atlantic/Cape_Verde",
  "CW America/Curacao", "CX Indian/Christmas", "CY Asia/Nicosia Asia/Famagusta Europe/Nicosia", "CZ Europe/Prague",
  "DE Europe/Berlin Europe/Busingen", "DJ Africa/Djibouti", "DK Europe/Copenhagen", "DM America/Dominica",
  "DO America/Santo_Domingo", "DZ Africa/Algiers", "EC America/Guayaquil Pacific/Galapagos", "EE Europe/Tallinn",
  "EG Africa/Cairo", "EH Africa/El_Aaiun", "ER Africa/Asmara Africa/Asmera", "ES Europe/Madrid Africa/Ceuta Atlantic/Canary",
  "ET Africa/Addis_Ababa", "FI Europe/Helsinki", "FJ Pacific/Fiji", "FK Atlantic/Stanley",
  "FM Pacific/Chuuk Pacific/Pohnpei Pacific/Kosrae Pacific/Truk Pacific/Ponape", "FO Atlantic/Faroe Atlantic/Faeroe",
  "FR Europe/Paris", "GA Africa/Libreville", "GB Europe/London", "GD America/Grenada", "GE Asia/Tbilisi", "GF America/Cayenne",
  "GG Europe/Guernsey", "GH Africa/Accra", "GI Europe/Gibraltar",
  "GL America/Nuuk America/Godthab America/Danmarkshavn America/Scoresbysund America/Thule", "GM Africa/Banjul",
  "GN Africa/Conakry", "GP America/Guadeloupe", "GQ Africa/Malabo", "GR Europe/Athens", "GS Atlantic/South_Georgia",
  "GT America/Guatemala", "GU Pacific/Guam", "GW Africa/Bissau", "GY America/Guyana", "HK Asia/Hong_Kong",
  "HN America/Tegucigalpa", "HR Europe/Zagreb", "HT America/Port-au-Prince", "HU Europe/Budapest",
  "ID Asia/Jakarta Asia/Pontianak Asia/Makassar Asia/Jayapura", "IE Europe/Dublin", "IL Asia/Jerusalem",
  "IM Europe/Isle_of_Man", "IN Asia/Kolkata Asia/Calcutta", "IO Indian/Chagos", "IQ Asia/Baghdad", "IR Asia/Tehran",
  "IS Atlantic/Reykjavik", "IT Europe/Rome", "JE Europe/Jersey", "JM America/Jamaica", "JO Asia/Amman", "JP Asia/Tokyo",
  "KE Africa/Nairobi", "KG Asia/Bishkek", "KH Asia/Phnom_Penh", "KI Pacific/Tarawa Pacific/Kanton Pacific/Enderbury Pacific/Kiritimati",
  "KM Indian/Comoro", "KN America/St_Kitts", "KP Asia/Pyongyang", "KR Asia/Seoul", "KW Asia/Kuwait", "KY America/Cayman",
  "KZ Asia/Almaty Asia/Qyzylorda Asia/Qostanay Asia/Aqtobe Asia/Aqtau Asia/Atyrau Asia/Oral", "LA Asia/Vientiane",
  "LB Asia/Beirut", "LC America/St_Lucia", "LI Europe/Vaduz", "LK Asia/Colombo", "LR Africa/Monrovia", "LS Africa/Maseru",
  "LT Europe/Vilnius", "LU Europe/Luxembourg", "LV Europe/Riga", "LY Africa/Tripoli", "MA Africa/Casablanca", "MC Europe/Monaco",
  "MD Europe/Chisinau", "ME Europe/Podgorica", "MF America/Marigot", "MG Indian/Antananarivo",
  "MH Pacific/Majuro Pacific/Kwajalein", "MK Europe/Skopje", "ML Africa/Bamako", "MM Asia/Yangon Asia/Rangoon",
  "MN Asia/Ulaanbaatar Asia/Hovd Asia/Choibalsan", "MO Asia/Macau", "MP Pacific/Saipan", "MQ America/Martinique",
  "MR Africa/Nouakchott", "MS America/Montserrat", "MT Europe/Malta", "MU Indian/Mauritius", "MV Indian/Maldives",
  "MW Africa/Blantyre",
  "MX America/Mexico_City America/Cancun America/Merida America/Monterrey America/Matamoros America/Chihuahua America/Ciudad_Juarez America/Ojinaga America/Mazatlan America/Bahia_Banderas America/Hermosillo America/Tijuana",
  "MY Asia/Kuala_Lumpur Asia/Kuching", "MZ Africa/Maputo", "NA Africa/Windhoek", "NC Pacific/Noumea", "NE Africa/Niamey",
  "NF Pacific/Norfolk", "NG Africa/Lagos", "NI America/Managua", "NL Europe/Amsterdam", "NO Europe/Oslo",
  "NP Asia/Kathmandu Asia/Katmandu", "NR Pacific/Nauru", "NU Pacific/Niue", "NZ Pacific/Auckland Pacific/Chatham",
  "OM Asia/Muscat", "PA America/Panama", "PE America/Lima", "PF Pacific/Tahiti Pacific/Marquesas Pacific/Gambier",
  "PG Pacific/Port_Moresby Pacific/Bougainville", "PH Asia/Manila", "PK Asia/Karachi", "PL Europe/Warsaw",
  "PM America/Miquelon", "PN Pacific/Pitcairn", "PR America/Puerto_Rico", "PS Asia/Gaza Asia/Hebron",
  "PT Europe/Lisbon Atlantic/Madeira Atlantic/Azores", "PW Pacific/Palau", "PY America/Asuncion", "QA Asia/Qatar",
  "RE Indian/Reunion", "RO Europe/Bucharest", "RS Europe/Belgrade",
  "RU Europe/Kaliningrad Europe/Moscow Europe/Kirov Europe/Volgograd Europe/Astrakhan Europe/Saratov Europe/Ulyanovsk Europe/Samara Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Barnaul Asia/Tomsk Asia/Novokuznetsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Chita Asia/Yakutsk Asia/Khandyga Asia/Vladivostok Asia/Ust-Nera Asia/Magadan Asia/Sakhalin Asia/Srednekolymsk Asia/Kamchatka Asia/Anadyr",
  "RW Africa/Kigali", "SA Asia/Riyadh", "SB Pacific/Guadalcanal", "SC Indian/Mahe", "SD Africa/Khartoum", "SE Europe/Stockholm",
  "SG Asia/Singapore", "SH Atlantic/St_Helena", "SI Europe/Ljubljana", "SJ Arctic/Longyearbyen", "SK Europe/Bratislava",
  "SL Africa/Freetown", "SM Europe/San_Marino", "SN Africa/Dakar", "SO Africa/Mogadishu", "SR America/Paramaribo",
  "SS Africa/Juba", "ST Africa/Sao_Tome", "SV America/El_Salvador", "SX America/Lower_Princes", "SY Asia/Damascus",
  "SZ Africa/Mbabane", "TC America/Grand_Turk", "TD Africa/Ndjamena", "TF Indian/Kerguelen", "TG Africa/Lome",
  "TH Asia/Bangkok", "TJ Asia/Dushanbe", "TK Pacific/Fakaofo", "TL Asia/Dili", "TM Asia/Ashgabat", "TN Africa/Tunis",
  "TO Pacific/Tongatapu", "TR Europe/Istanbul", "TT America/Port_of_Spain", "TV Pacific/Funafuti", "TW Asia/Taipei",
  "TZ Africa/Dar_es_Salaam", "UA Europe/Kyiv Europe/Kiev Europe/Simferopol Europe/Uzhgorod Europe/Zaporozhye",
  "UG Africa/Kampala", "UM Pacific/Midway Pacific/Wake Pacific/Johnston",
  "US America/New_York America/Detroit America/Kentucky/Louisville America/Kentucky/Monticello America/Indiana/Indianapolis America/Indiana/Vincennes America/Indiana/Winamac America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Vevay America/Chicago America/Indiana/Tell_City America/Indiana/Knox America/Menominee America/North_Dakota/Center America/North_Dakota/New_Salem America/North_Dakota/Beulah America/Denver America/Boise America/Phoenix America/Los_Angeles America/Anchorage America/Juneau America/Sitka America/Metlakatla America/Yakutat America/Nome America/Adak Pacific/Honolulu America/Indianapolis America/Louisville",
  "UY America/Montevideo", "UZ Asia/Samarkand Asia/Tashkent", "VA Europe/Vatican", "VC America/St_Vincent",
  "VE America/Caracas", "VG America/Tortola", "VI America/St_Thomas", "VN Asia/Ho_Chi_Minh Asia/Saigon", "VU Pacific/Efate",
  "WF Pacific/Wallis", "WS Pacific/Apia", "YE Asia/Aden", "YT Indian/Mayotte", "ZA Africa/Johannesburg", "ZM Africa/Lusaka",
  "ZW Africa/Harare",
];

let map: Map<string, string> | null = null;
/** zone id → ISO country code ("Europe/Istanbul" → "TR"); zones of no country (UTC) are absent. */
export function zoneCountries(): Map<string, string> {
  if (map) return map;
  map = new Map();
  for (const row of ROWS) {
    const [code, ...zones] = row.split(" ");
    for (const z of zones) map.set(z, code!);
  }
  return map;
}

// abbreviation → the main zones that use it (a curated list: Intl writes most zones as "GMT+3", so these are what people
// actually type; summer and winter forms both, CST for the Americas and China)
const ABBREVIATIONS: Record<string, string> = {
  "UTC GMT": "UTC Europe/London Europe/Dublin Africa/Abidjan Africa/Accra Africa/Dakar Atlantic/Reykjavik",
  "BST": "Europe/London", "IST": "Asia/Kolkata Asia/Calcutta Europe/Dublin Asia/Jerusalem",
  "WET WEST": "Europe/Lisbon Atlantic/Canary Atlantic/Madeira Atlantic/Faroe Atlantic/Faeroe",
  "CET CEST": "Europe/Berlin Europe/Paris Europe/Madrid Europe/Rome Europe/Amsterdam Europe/Brussels Europe/Vienna Europe/Zurich Europe/Stockholm Europe/Oslo Europe/Copenhagen Europe/Warsaw Europe/Prague Europe/Budapest Europe/Belgrade Europe/Zagreb Europe/Ljubljana Europe/Bratislava Europe/Luxembourg Europe/Monaco Europe/Malta Europe/Andorra Europe/Tirane Europe/Sarajevo Europe/Skopje Europe/Podgorica Europe/Gibraltar Europe/Vaduz Europe/San_Marino Europe/Vatican Africa/Algiers Africa/Tunis Africa/Ceuta",
  "EET EEST": "Europe/Athens Europe/Helsinki Europe/Kyiv Europe/Kiev Europe/Bucharest Europe/Sofia Europe/Riga Europe/Tallinn Europe/Vilnius Europe/Chisinau Asia/Nicosia Asia/Beirut Africa/Cairo Africa/Tripoli Europe/Kaliningrad",
  "MSK": "Europe/Moscow Europe/Simferopol Europe/Kirov Europe/Volgograd Europe/Minsk", "TRT": "Europe/Istanbul",
  "GST": "Asia/Dubai Asia/Muscat", "PKT": "Asia/Karachi", "NPT": "Asia/Kathmandu Asia/Katmandu", "IRST": "Asia/Tehran",
  "AFT": "Asia/Kabul", "UZT": "Asia/Tashkent Asia/Samarkand", "AZT": "Asia/Baku", "GET": "Asia/Tbilisi", "AMT": "Asia/Yerevan",
  "ICT": "Asia/Bangkok Asia/Ho_Chi_Minh Asia/Saigon Asia/Phnom_Penh Asia/Vientiane", "WIB": "Asia/Jakarta Asia/Pontianak",
  "SGT": "Asia/Singapore", "MYT": "Asia/Kuala_Lumpur Asia/Kuching", "PHT": "Asia/Manila", "HKT": "Asia/Hong_Kong",
  "JST": "Asia/Tokyo", "KST": "Asia/Seoul Asia/Pyongyang",
  "AEST AEDT": "Australia/Sydney Australia/Melbourne Australia/Brisbane Australia/Hobart Australia/Lindeman",
  "ACST ACDT": "Australia/Adelaide Australia/Darwin Australia/Broken_Hill", "AWST": "Australia/Perth",
  "NZST NZDT": "Pacific/Auckland",
  "EST EDT ET": "America/New_York America/Toronto America/Detroit America/Indiana/Indianapolis America/Kentucky/Louisville America/Nassau America/Jamaica America/Panama America/Cancun America/Montreal",
  "CST CDT CT": "America/Chicago America/Winnipeg America/Mexico_City America/Regina America/Guatemala America/Costa_Rica America/El_Salvador America/Tegucigalpa America/Managua America/Belize America/Monterrey America/Merida America/Havana Asia/Shanghai Asia/Taipei",
  "MST MDT MT": "America/Denver America/Phoenix America/Edmonton America/Boise America/Hermosillo America/Ciudad_Juarez",
  "PST PDT PT": "America/Los_Angeles America/Vancouver America/Tijuana", "AKST AKDT": "America/Anchorage America/Juneau",
  "HST": "Pacific/Honolulu", "NST NDT": "America/St_Johns",
  "AST ADT": "America/Halifax America/Puerto_Rico America/Santo_Domingo America/Barbados Atlantic/Bermuda Asia/Riyadh Asia/Baghdad Asia/Kuwait Asia/Qatar Asia/Bahrain",
  "BRT": "America/Sao_Paulo America/Bahia America/Fortaleza America/Recife America/Belem", "ART": "America/Argentina/Buenos_Aires America/Buenos_Aires",
  "SAST": "Africa/Johannesburg Africa/Maseru Africa/Mbabane",
  "CAT": "Africa/Maputo Africa/Harare Africa/Lusaka Africa/Kigali Africa/Gaborone Africa/Blantyre Africa/Lubumbashi Africa/Bujumbura Africa/Windhoek Africa/Juba Africa/Khartoum",
  "EAT": "Africa/Nairobi Africa/Addis_Ababa Africa/Dar_es_Salaam Africa/Kampala Africa/Mogadishu Africa/Djibouti Africa/Asmara Africa/Asmera Indian/Antananarivo",
  "WAT": "Africa/Lagos Africa/Kinshasa Africa/Luanda Africa/Douala Africa/Libreville Africa/Malabo Africa/Niamey Africa/Ndjamena Africa/Porto-Novo Africa/Brazzaville Africa/Bangui",
};
let abbr: Map<string, string> | null = null;
/** zone id → the abbreviations people type for it ("America/New_York" → "EST EDT ET"). */
export function zoneAbbreviations(): Map<string, string> {
  if (abbr) return abbr;
  abbr = new Map();
  for (const [names, zones] of Object.entries(ABBREVIATIONS)) for (const z of zones.split(" ")) abbr.set(z, `${abbr.get(z) ?? ""} ${names}`.trim());
  return abbr;
}
