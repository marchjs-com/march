`csvField(value, separator?, safe?)`, bir değeri CSV dosyasının doğru tırnaklanmış tek bir hücresine çevirir. CSV, bir
ad virgül içerene, bir not satır sonu içerene ya da bir metin tırnak içerene dek basit görünür; o zaman düz birleştirmeyle
kurulan dosya sütunları bozar. Ayrıca bilinen bir saldırıya karşı korur: `=`, `+`, `-` ya da `@` ile başlayan hücreyi Excel ve
Sheets formül olarak çalıştırır; böylece kullanıcının yazdığı metin dosya okuyabilir ya da dışarıyı çağırabilir. `toCSV()`
her hücre için bunu kullanır; CSV satırlarını kendiniz yazarken doğrudan çağırırsınız.

## Ne zaman kullanılır

- CSV satırını elle kurarken ya da tablo olmayan bir şeyi dışa aktarırken: her değer için **csvField**.
- Tablo satırlarını dışa aktarmak: `toCSV()` ya da `table.exportCSV()`; bunu sizin yerinize çağırırlar.
- CSV okumak: bu yalnızca yazar; ayrıştırmaz.

## Parametreler

- `value` - herhangi bir değer; `null` ve `undefined` boş hücre olur, geri kalanı `String()` ile dönüştürülür.
- `separator` - sütun ayırıcı (varsayılan `","`; Excel'in beklediği yerel ayarlar için `";"`). Ayırıcıyı içeren hücre
  tırnaklanır.
- `safe` - varsayılan `true`: `=`, `+`, `-`, `@`, sekme ya da satır başı ile başlayan metnin başına `'` konur; böylece tablo
  programı onu metin olarak gösterir. `-5` ya da `+3.2` gibi düz sayılara dokunulmaz. Ham metin istediğiniz güvenilir veri
  için `false` verin.

## Dönüş değeri

Hücrenin metni. Tırnak, satır sonu, ayırıcı ya da baştaki veya sondaki boşluk içeriyorsa çift tırnakla sarılır (iç tırnaklar
RFC 4180'in dediği gibi ikiye katlanır); aksi halde olduğu gibi döner.

## Örnek

```ts
import { csvField } from "march/table";

csvField("plain");                  // plain
csvField("Smith, John");            // "Smith, John"
csvField('He said "hi"');           // "He said ""hi"""
csvField("=HYPERLINK(\"http://evil\")"); // "'=HYPERLINK(""http://evil"")"   (neutralised and quoted)
csvField(-5);                       // -5   (a number stays a number)
csvField("a;b", ";");               // "a;b"

const line = ["Ada", 36, "ada@example.com"].map((v) => csvField(v)).join(",");
```

## Sık yapılan hatalar

- Değerleri tırnaklamadan `","` ile birleştirmek: verideki her virgül ya da satır sonu sütunları kaydırır.
- Kullanıcı metni için `safe`'i kapatmak: dosyayı formül enjeksiyonuna açar.
- Hücrelerde birleştirmedekinden farklı `separator` kullanmak: ikisine de aynısını verin.
