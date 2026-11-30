`JsonEditor`, JSON düzenlemek için bir form alanıdır. Kişiler onu metin olarak yazabilir; canlı bir "Invalid JSON at line 3,
column 5" iletisi ve bir Format düğmesi vardır; ya da değerleri yerinde düzenledikleri, anahtar ekleyip sildikleri ve her
değerin türünü gördükleri bir ağaca geçebilirler. İki görünüm de aynı isteğe bağlı JSON Schema'yı ve senin `validate`
işlevini denetler. Ayarlar, özellik bayrakları, API gövdeleri ve elle düzenlenen her yapılandırma için kullan.

## Ne zaman kullanılır

- Değeri bir JSON belgesi olan alan (bir nesne, dizi, herhangi bir JSON değeri): **JsonEditor**.
- Bilinen alanları olan sabit bir ayar kümesi: **Form** ve sıradan girişlerle bir form kur; kişiler daha az hata yapar.
- Yalnızca bir liste ya da anahtar-değer çiftleri: **ListEditor** ya da **KeyValueEditor**.
- Vurgulu, bir dilde kaynak kodu: **CodeEditor**; JsonEditor yalnızca JSON değerleri içindir.
- Metin görünümü olmadan bir JSON ağacını düzenlemek: **TreeEditor** (JsonEditor ağaç görünümü için onu kullanır).

## Nasıl çalışır

Değer metin değil, ayrıştırılmış JSON'dur (bir nesne, dizi, sayı, dize, boolean ya da `null`). Bileşen metni ayrı tutar;
böylece yazma asla bozulmaz:

- Metindeki her değişiklik ayrıştırılır. Ayrışırsa `value` / `bind:value` / `onChange` ayrıştırılmış değeri alır.
  Ayrışmazsa tekrar geçerli olana dek ham metni (bir dize) alır; böylece durumun hep kutudakini yansıtır. Boş metin `null`
  verir.
- Dışarıdan değişen bir değer biçimlendirilmiş JSON olarak gösterilir (girinti `indent`, varsayılan 2). Dikkat: dışarıdan
  ayarladığın bir dize olduğu gibi gösterilir (ham metin sayılır), tırnaklı bir JSON dizesi olarak değil.
- İletiler metnin altında görünür: söz dizimi hatası için "Invalid JSON at line L, column C: ..."; ayrışan ama `schema`'yı
  bozan bir değer için ilk şema sorunu (yolu, iki nokta ve sorun; daha fazlası varsa "(+2 more)"); şemayı geçen değer için
  `validate` iletin. Her şey yolundaysa ve `status` `false` değilse "Valid JSON" görünür. Textarea `aria-invalid` alır ve
  ileti `aria-describedby` ile bağlanır.
- **Format** düğmesi metni geçerli girintiyle yeniden yazar; metin geçersizken devre dışıdır, `format={false}` ya da alan
  salt okunur olduğunda gizlenir. `tabIndent={false}` vermedikçe Tab iki boşluk ekler.
- Görünüm seçici (Text / Tree hap sekmeleri), `modes`'tan birden fazlası sunulunca görünür (varsayılan ikisi). `mode` ilk
  görünümdür. Metin bozukken ağaç sekmesi devre dışı işaretlenir ve kendini açıklar ("Fix the JSON to see the tree"); ağaç
  ilk gösterildiğinde tembel yüklenir; yalnızca metin kullanan bir form küçük kalır. Ağaçtaki düzenlemeler değere ve metne
  hemen yazılır.

## Prop'lar

- `value`, `bind:value`, `onChange` - JSON değeri (varsayılan `null`).
- `mode`, `modes` - ilk görünüm ve sunulan görünümler: `"text"`, `"tree"`.
- `schema` - bir JSON Schema alt kümesi (type, properties, required, items, enum, min / max, pattern, format...); iki
  görünümde de denetlenir; sorunlar metin görünümünde listelenir, ağaç satırlarında işaretlenir.
- `validate(value)` - ek denetim: bir sorun için ileti dizesi ya da `null` döndür.
- `rows` - metin görünümünün satır cinsinden yüksekliği (varsayılan 8). `indent` - biçimlendirme boşluğu (varsayılan 2).
  `expand` - başta açık ağaç düzeyleri (varsayılan 2).
- `format`, `status`, `tabIndent` - Format düğmesini, "Valid JSON" satırını ve Tab girintisini açar/kapatır (varsayılan hepsi
  açık).
- `labels` - kendi metinlerin: `text`, `tree`, `view`, `treeName`, `fixFirst`, `valid`, `format`, `invalid(line, column,
  message)` ve `more(count)`.
- `disabled`, `readonly`, `required`, `name`, `id`, `class`, `aria-*`, `onFocus`, `onBlur` - olağan alan prop'ları.

## Örnek

```tsx
import { JsonEditor } from "march/ui";

const schema = {
  type: "object",
  required: ["port"],
  properties: {
    port: { type: "number", minimum: 1, maximum: 65535 },
    host: { type: "string" },
  },
} as const;

export function ServerConfig() {
  let $config: unknown = { host: "localhost", port: 8080 };

  return (
    <div>
      <JsonEditor bind:value={$config} schema={schema} mode="tree" rows={10} />
      <pre>{JSON.stringify($config)}</pre>
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Metin görünümü bir Textarea'dır (tek aralıklı, yazım denetimi kapalı); iletisi durum olarak duyurulur ve
`aria-describedby` ile ona bağlıdır. Text / Tree seçici bir sekme listesidir; panel etiketli bir sekme panelidir. Ağaç
görünümü kendi klavye gezintisi olan etiketli bir ağaçtır (bkz. TreeEditor). Metin görünümünde Tab girinti ekler; Tab odağı
alandan çıkarsın istiyorsan `tabIndent`'i kapat.

## Sık yapılan hatalar

- `value`'yu metin sanmak: ayrıştırılmış değerdir; metin geçersizken ham dizedir. Bu yüzden nesne gibi kullanmadan önce
  `typeof` denetle ya da `validate` ve iletiye güven.
- Şema hatasının `onChange`'i engellemesini beklemek: engellemez; değer yine yayılır ve ileti gösterilir. Kaydetmeden önce
  değeri kendin denetle.
- Dışarıdan bir JSON dizesi değeri verip tırnak beklemek: ham metin olarak gösterilir.
