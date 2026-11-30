`csvText`, bir grafiğin arkasındaki veriyi CSV metni olarak döndürür. Her March grafiği ekran okuyucular için görsel olarak
gizli bir veri tablosu içerir; `csvText` o tabloyu okur, böylece dışa aktarılan şey yardımcı teknoloji kullanıcılarının
aldığıyla, grafiğin kendi etiketleri ve sayı biçimiyle birebir aynıdır.

## Ne zaman kullanılır

- Bir grafik için "veriyi indir": `csvText` (ya da dosyayı da kaydeden **exportChart** `"csv"` ile).
- Grafiği resim olarak: **svgText** / **pngBlob**.
- Grafiğin değil kendi uygulama verinizin CSV'si: satırlarınız üzerinde tablo yardımcılarını (`toCSV`) kullanın.

## Nasıl çalışır

`root` içindeki ilk `<table>`'ı arar; yoksa `""` döner. Her `<tr>` için her hücreyi (`th` ya da `td`) alır, metnini okur ve
tablo dışa aktarmasıyla aynı kurallarla kaçışlar: virgül, tırnak ya da satır sonu içeren alanlar tırnağa alınır ve içteki
tırnaklar ikilenir; `=`, `+`, `-`, `@`, sekme ya da satır başı ile başlayan metin (hesap tablosu formülleri) başına kesme işareti
alır ki hesap tablosu çalıştırmasın; düz sayılar hariç. Satırlar `\r\n` ile birleştirilir ve metin bayt sırası işaretiyle
(BOM) başlar; böylece Excel UTF-8'i doğru okur.

## Parametreler

- `root` — veri tablosunu içeren grafik sarmalayıcısı.

## Dönüş değeri

CSV metni; tablo bulunamazsa `""`.

## Örnek

```ts
import { csvText } from "march/charts";

const chart = document.querySelector<HTMLElement>("#signups")!;
const csv = csvText(chart);
if (csv) {
  console.log(csv.slice(1).split("\r\n")[0]); // header row (slice(1) drops the byte order mark)
}
```

## Sık yapılan hatalar

- `<svg>` öğesini vermek: tablo svg'nin kardeşidir; ikisini de içeren sarmalayıcıyı verin.
- Kesme işaretini hata sanmak: kasıtlıdır, formül enjeksiyonuna karşı korur.
- Veri tablosu çizilmeyen grafikte (tablosuz özel grafik) kullanmak: `""` alırsınız.
