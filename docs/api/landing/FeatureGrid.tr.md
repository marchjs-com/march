`FeatureGrid`, bir ürünün ne yaptığını, her biri bir ikon, bir başlık ve bir cümlelik metin içeren küçük karolardan oluşan
bir ızgara olarak sunar. Bir açılış sayfasının "ne elde edersiniz" bölümüdür ve dört görünümü vardır: kartlar, yalın,
liste ve asimetrik bir bento vitrini.

## Ne zaman kullanılır

- Bir bakışta okunan özellikler, faydalar ya da adımlar: **FeatureGrid**.
- Planlar ve fiyatlar: `Pricing`. Müşteri alıntıları: `Testimonials`. Rakamlar: `StatsBand`.
- Kaydırdıkça değişen görsellerle tek uzun bir anlatım: `ScrollStory`.

## Nasıl çalışır

Her öğe `{ icon?, title, body?, href?, tone?, span?, media? }` biçimindedir. Karo bir liste satırıdır (ikon başta, başlık
`h3`, metin bir paragraf); `cards` ve `bento`'da bir `Card` içinde durur. Bir satırdaki karoların yüksekliği eşittir ve
telefonda ızgara tek sütun olur.

- `cards` (varsayılan): `cols` sütunlu (2, 3 ya da 4; varsayılan 3) kartlar; ikon karoları tema tonları arasında döner,
  böylece ızgara renkli olur.
- `plain`: kutusuz, yalnız ikon ve metin (yoğun pazarlama sayfaları). İkon tonu `primary`'dir.
- `list`: ikonu metnin yanında, iki sütun; faydaların kontrol listesi gibi.
- `bento`: farklı boyutlarda karolar (`span`: `normal`, `wide`, `tall`, `big`); her birinin altında isteğe bağlı `media`
  (görsel, grafik, arayüz parçası) olabilir. `cols`'u yok sayar.
- `href` başlığı bağlantı yapar ve karonun tamamı bağlantı görünümü alır. `tone` bir karonun ikon rengini belirler
  (`primary`, `info`, `success`, `violet`, `warn`, `pink`, `teal`).
- **İşaretçi ışığı.** `cards` ve `bento`'da yumuşak bir parıltı ve kenarlık ışığı işaretçiyi ızgara boyunca izler; tek bir
  dinleyici tüm karolara hizmet eder. `spotlight={false}` kapatır.
- **Giriş.** Karolar `Reveal` ile art arda girer (`reveal`, varsayılan `"up"`; `"none"` kapatır).

## Prop'lar

- `items` (zorunlu) — özellikler.
- `variant` — `"cards"` (varsayılan), `"plain"`, `"list"` ya da `"bento"`.
- `cols` — `2`, `3` (varsayılan) ya da `4`; `cards` ve `plain` kullanır.
- `spotlight` — kartlarda ve bento'da işaretçi ışığı (varsayılan true).
- `reveal`, `class` — yukarıdaki gibi (`class` kök `.m-fg` üzerine gider).

## Örnek

```tsx
import { FeatureGrid } from "march/landing";
import { zap, shield, globe } from "march/icons";

function Why() {
  return <FeatureGrid
    variant="cards"
    cols={3}
    items={[
      { icon: zap, title: "Fast by default", body: "Components run once; only the changed text node updates." },
      { icon: shield, title: "Safe", body: "Escaping and strict CSP support are built in.", href: "/docs/security" },
      { icon: globe, title: "Global", body: "Translations, right-to-left text and locale-aware formats.", tone: "teal" },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

Her karo `h3` başlıklı bir `article`'dır; ızgara başlıklı öğelerin bir listesi gibi okunur. Bağlantılı karonun başlığında
sıradan bir bağlantı vardır (karo başına bir Tab durağı). İşaretçi ışığı yalnız görseldir. Azaltılmış hareket karoları
girişsiz gösterir.

## Sık yapılan hatalar

- `cols`'u `bento` ya da `list` ile kullanmak: bento onu yok sayar, list her zaman iki sütundur.
- Her bento karosuna `span: "big"` vermek: ızgaranın şeklini karışım yaratır; `big` ve `tall`'u az kullanın.
- `body` içine birkaç cümle yazmak: karolar okunmaz, taranır; bir iki satırda tutun.
- Başlıksız ikonlar: başlık zorunludur ve ekran okuyucuların duyurduğu şeydir.
