`JsonView`, JSON benzeri bir değeri açılıp kapanan, salt okunur bir ağaç olarak gösterir: bir API yanıtı, bir ayar
nesnesi, bir günlük kaydı, hata ayıklarken bir deponun durumu. Anahtarlar, metinler, sayılar, mantıksal değerler ve
`null` her biri kendi tema rengini alır. Her nesne ve dizi onu açıp kapatan bir düğmedir; kapalı olan kaç anahtar ya da
öğe taşıdığını gösterir; böylece büyük bir yanıt da okunur kalır. Tarihler ISO metni olarak yazılır, döngüsel bir
başvuru sonsuza dek dönmek yerine işaretlenir.

## Ne zaman kullanılır

- Biçimini önceden bilmediğin yapılandırılmış veriyi incelemek (geliştirici araçları, yönetim ekranları, webhook'lar,
  hata ayrıntıları): **JsonView**.
- Aynı veriyi insanların kopyalayacağı kaynak metin olarak göstermek: `JSON.stringify(value, null, 2)` ile
  **CodeView**.
- JSON düzenlemek: JsonView değil (salt okunurdur), bir kod düzenleyici bileşeni.
- Son kullanıcı için bilinen alanlar ("Ad", "E-posta"): tanım listesi gibi okunan **KeyValue**.

## Nasıl çalışır

`JsonView`, kök `<ul>`'u olan bir `<div class="m-json">` döndürür. `value`'yu (bir değer ya da erişimci) okur; değer
değişince ağaç yeniden kurulur; elle açılan ya da kapatılan dallar olduğu gibi kalır.

Her girdi bir liste öğesidir:

- ilkel değerler kendi türünün renginde bir yapraktır: metinler tırnaklı (`"text"`), `undefined` `undefined` olarak,
  bigint `12n` olarak yazılır;
- `Date`, ISO metniyle bir yapraktır;
- nesne ya da dizi `aria-expanded` taşıyan bir `<button>`'dur: anahtarı, açılış parantezi ve kapalıyken `3 keys }` ya
  da `5 items ]` gibi bir özet. Alt öğeler yalnızca açılınca yaratılır (çoğu kapalı dev bir ağaç ucuzdur) ve her
  yeniden açılışta yeniden yaratılır;
- kökten o noktaya giden yolda zaten görülmüş bir değer `[circular]` olarak gösterilir. Aynı nesne iki kardeş yerde
  iki kez gösterilir; yalnızca gerçek bir döngü kesilir.

`open`'dan sığ düzeyler açık başlar; varsayılan `open={1}` yalnızca kökü açar.

## Prop'lar

- `value` — gösterilecek veri (herhangi bir değer ya da erişimcisi). Bir işlev erişimci olarak okunur: göstermek
  istediğin işlevi `() => fn` diye sar ve `describe` ver.
- `open` — kaç düzeyin açık başlayacağı. Varsayılan 1. `0` tamamen kapalı başlar. Ağaç kurulurken okunur.
- `labels` — kendi metinlerin: `{ items, keys, circular }`. Varsayılan: çevrilmiş "items" ve "keys", ve
  `"[circular]"`.
- `arrow` — aç / kapa oku: `true` (varsayılan, dönen bir Chevron), `false` (ok yok) ya da `(open) => düğüm`; burada
  `open()` o düğümün durumunun canlı erişimcisidir.
- `describe` — `(value) => metin | null`: düz JSON olmayan değerler (işlev, DOM öğesi, sinyal, sınıf örneği) için
  metnin. Metin döndürürsen o metin yaprak olarak gösterilir; `null` / `undefined` değeri JsonView'a bırakır.
- `label` — kök listenin erişilebilir adı.
- `class` — köke eklenen sınıflar.

## Örnek

```tsx
import { JsonView } from "march/data";

function WebhookDetails(props: { delivery: () => { id: string; payload: unknown } }) {
  return <section>
    <h3>Payload</h3>
    {/* two levels open; closed objects say "4 fields }" instead of "4 keys }" */}
    <JsonView
      value={() => props.delivery().payload}
      open={2}
      label="Webhook payload"
      labels={{ items: "entries", keys: "fields" }}
      describe={(v) => (v instanceof Element ? `<${v.tagName.toLowerCase()}>` : null)}
    />
  </section>;
}
```

## Erişilebilirlik ve klavye

Ağaç iç içe listelerdir; kök liste adını `label`'dan alır. Her nesne ve dizi `aria-expanded` taşıyan yerel bir açma
düğmesidir: Tab aralarında gezer, Enter ya da Boşluk birini açar ve kapar. Bilerek ARIA ağacı yapılmamıştır; öğrenilecek
bir ok tuşu düzeni yoktur. Renk tek ipucu değildir: metinler tırnaklarını korur, parantezler yapıyı gösterir.

## Sık yapılan hatalar

- `value` değişince `open`'ın ağacı sıfırlamasını beklemek: elle açılan ya da kapatılan dallar durumunu korur; `open` yalnız
  kimsenin dokunmadığı dalların başlangıç durumunu belirler.
- Bir işlevi göstermek için `value` olarak vermek: erişimci olarak çağrılır. `value={() => fn}` ve `describe` kullan.
- 10.000 öğeli bir diziyi yüksek bir `open` ile çizmek: açılan her düzey bütün satırlarını kurar. Büyük veride `open`'ı
  düşük tut, insanlar kendisi açsın.
- Son kullanıcıya özet göstermek için kullanmak: `created_at` gibi ham anahtarlar geliştiriciler içindir; son kullanıcı
  için KeyValue kullan.
