`PixelFont`, metni bir piksel yazı tipiyle, tam metin kadar geniş küçük bir LED ekranına yazar. Yazı tipleri March'ın
kendi çizimleridir: tüm Türkçe harfleri (Ç Ğ İ Ö Ş Ü ç ğ ı ö ş ü, Â â) ve ₺ ile €'yu içeren `"5x7"`, ve aynı harflerin
bir sütun daha kalın hali olan `"8x8"`. Harfler orantılıdır ("i" dar, "m" geniş), rakamların hepsi aynı genişliktedir;
böylece değişen bir sayı zıplamaz. `:heart:` satıra piksel emoji koyar. LED ailesinin duran üyesidir: LED tarzında
bir etiket, rozet, fiyat ya da başlık.

## Ne zaman kullanılır

- LED ekranında duran yazı: **PixelFont**.
- Kayan, daktilo gibi yazılan, yanıp sönen ya da başka sahnelerle değişen yazı: **LedBoard**.
- Birkaç satırdan oluşan ya da çizimlerle karışık kendi yerleşimin: metni `layoutText` / `wrapText` ile yerleştir ve
  bir **LedMatrix** üzerine çiz.
- Gövde metni, uzun uzun okunan her şey: normal HTML metni. LED yazısı bir süslemedir; canvas seçilemez, metin olarak
  büyütülemez ve tarayıcı tarafından çevrilemez.

## Nasıl çalışır

`PixelFont` bir kez çalışır ve `text` ya da bir yerleşim prop'u değiştikçe bir resim hesaplar: `layoutText`'i çağırır
(tek satır, 8 LED yüksekliğinde: 0–6. satırlar harfler, 7. satır alt uzantılar ve çengeller), çevresine `margin` LED
ekler ve ekrana yerleştirir. Bu resmi bir `LedMatrix` gösterir ve yalnız değişen LED'leri yeniden boyar; bu yüzden bir
sayıyı her saniye güncellemek ucuzdur.

- Genişlik: metnin genişliği artı `2 × margin`, ya da verildiyse `cols` (metin o zaman `align`'a göre yerleşir, daha
  genişse kırpılır). Yükseklik: her zaman `8 + 2 × margin` satır.
- Yazı tipinde olmayan bir karakter önce temel harfine (é → e, Å → A), o da yoksa "?" işaretine düşer.
- `:ad:` yalnız ad hazır ya da kayıtlı bir çizimse piksel emoji olur (ad büyük harf, rakam, `-` ve `_` içerebilir);
  değilse metin yazıldığı gibi kalır ve yazıldığı gibi okunur. Hareketli
  emojiler ilk kareleriyle çizilir (PixelFont canlandırmaz).
- Erişilebilir ad metnin kendisidir; bilinen `:ad:` belirteçleri adlarıyla okunur (`:thumbs-up:` → "thumbs up"); bilinmeyen
  belirteç yazıldığı gibi okunur.

## Prop'lar

- `text` — metin (dize ya da sayı). `:ad:` bir piksel emoji gösterir (`LED_SPRITE_NAMES`'e bak). Tek satırdır:
  satır kaydırma yoktur.
- `font` — `"5x7"` (varsayılan) ya da `"8x8"` (daha kalın, harf başına bir sütun daha geniş).
- `spacing` — harfler arasındaki LED sayısı. Varsayılan 1.
- `ink` — harflerin rengi, `"#rgb"` / `"#rrggbb"`; varsayılan ekranın rengi. Emojiler kendi renklerini korur. Yalnız
  `color` `"rgb"` (varsayılan) iken görünür.
- `cols` — LED cinsinden sabit ekran genişliği; varsayılan metin genişliği artı kenar boşlukları. Eşit genişlikte bir
  rozet sütunu ya da boyutu değişmemesi gereken bir sayaç için kullanışlıdır.
- `align` — daha geniş ekranda metnin yeri: `"start"`, `"center"` (varsayılan) ya da `"end"`.
- `margin` — metnin her yanındaki boş LED sayısı. Varsayılan 1.
- `label` — metin tek başına yetmediğinde erişilebilir ad ("7" → "7 kişi bekliyor").
- `class` — köke eklenen sınıflar (kök ayrıca `m-pixel-font` taşır).
- `shape`, `gap`, `roundness`, `bloom`, `ghost`, `scanlines`, `color`, `panel`, `pitch` — LedMatrix'teki gibi LED
  görünümü.

`class` dışındaki her prop düz değer ya da sinyal alır.

## Örnek

```tsx
import { onCleanup } from "march";
import { PixelFont } from "march/led";

function QueueBadge(props: { waiting: number }) {
  let $now = new Date();
  const id = setInterval(() => { $now = new Date(); }, 1000);
  onCleanup(() => clearInterval(id));
  const hhmm = () => `${String($now.getHours()).padStart(2, "0")}:${String($now.getMinutes()).padStart(2, "0")}`;
  return <div class="queue">
    <PixelFont text="Sıradaki :bell:" color="amber" pitch={6} />
    {/* fixed width: the badge keeps its size whether 7 or 17 people wait */}
    <PixelFont text={props.waiting} cols={16} align="end" font="8x8" ink="#3ddc84"
      label={`${props.waiting} people waiting`} pitch={6} />
    <PixelFont text={hhmm()} shape="square" panel="theme" pitch={4} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Ekran, `label` ya da metinle adlandırılmış bir `role="img"`'dir. Ekran okuyucular "LED ekran" değil, sözcükleri duyar.
Klavye davranışı yoktur ve hareket etmez. Kullanıcıların kopyalaması ya da çevirmesi gerekebilecek önemli bilgiyi
ayrıca gerçek metin olarak da sun.

## Sık yapılan hatalar

- Uzun metnin satır kaydırmasını ya da kaymasını beklemek: PixelFont tek satırdır. Kaydırmak için LedBoard, birkaç
  satır için kendi LedMatrix'inle `wrapText` kullan.
- `cols`'u metinden küçük vermek: metin kenarda kırpılır, üç nokta konmaz.
- `:heart:` yerine emoji karakteri ("❤") yazmak: yazı tipinde karşılığı yoktur, "?" çizilir.
- `color="amber"` ile `ink` kullanmak: tek renkli ekranlar LED başına rengi yok sayar.
