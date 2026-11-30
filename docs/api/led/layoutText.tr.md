`layoutText(text, options?)` bir metni LED piksellerine çevirir: metni March'ın piksel yazı tiplerinden biriyle, tam
metin kadar geniş ve 8 LED yüksekliğinde yeni bir `LedFrame`'e çizer ve her harfin nereye düştüğünü söyler. PixelFont
ve LedBoard'un arkasındaki metin motorudur; metni kendi LED çizimlerine koyabilmen için dışa açılmıştır: bir grafiğin
üstünde etiket, bir çizimin yanında skor, kendin canlandırdığın bir yazı.

## Ne zaman kullanılır

- `blit` ile kurduğun özel bir LED resminin içinde metin: **layoutText**.
- Yalnız metin göstermek: **PixelFont** (duran) ya da **LedBoard** (hareketli) yerleşimi senin yerine yapar.
- Yalnız genişlik (ortalamak, sığıp sığmadığını görmek için): `textWidth`. Bir genişliğe sığan birkaç satır:
  `wrapText`.

## Nasıl çalışır

- Metin grafem kümelerine bölünür; işaretli bir Türkçe harf ya da birleşik bir karakter tek birim kalır. Adı bilinen
  bir çizim olan `:ad:` belirteçleri piksel emojiye dönüşür (bilinmeyen adlar harf olarak kalır).
- Her harf yazı tipinden çizilir: 0–6. satırlar harfi, 7. satır alt uzantıları ve çengelleri (ç, ş, g, y) tutar.
  Harfler çizildikleri genişliğe kırpılır; rakamlar sabit 5 genişliği korur ("8x8"de 6), böylece sayılar hizalanır.
- Olmayan bir karakter önce temel harfine (é → e), sonra "?" işaretine düşer. Boşluk (ya da bölünmez boşluk) `space`
  LED genişliğindedir; her iki öğe arasına `spacing` LED konur.
- Emojiler yanan sütunlarına kırpılır ve dikeyde ortalanır; palet renklerini korurlar. Hareketli emojiler `time`
  anındaki kareyle çizilir.
- Her çağrı yeni bir resim ayırır; metin değişmiyorsa sonucu sakla.

## Parametreler

- `text` — yerleştirilecek metin (`null` / `undefined` boş resim verir).
- `options.font` — `"5x7"` (varsayılan) ya da `"8x8"` (daha kalın).
- `options.spacing` — öğeler arası LED sayısı. Varsayılan 1.
- `options.space` — bir boşluğun genişliği. Varsayılan 3, "8x8" ile 4.
- `options.rgb` — harflerin rengi, `ledColor`'dan gelen saklanan renk olarak; varsayılan 0, ekranın rengi.
- `options.time` — hareketli emojilerin karesini seçmek için ms cinsinden saat. Varsayılan 0.

## Dönüş değeri

`{ frame, parts }`: `frame` bir `LedFrame`'dir (`cols` = metin genişliği, `rows` = 8); `parts` her harfi ya da emojiyi
`{ text, x, w, emoji }` olarak listeler: kaynak metni, ilk sütunu, genişliği ve emoji olup olmadığı. İmleç, tek bir
harfi vurgulama ya da daktilo efekti için `parts`'ı kullan.

## Örnek

```tsx
import { LedMatrix, ledFrame, blit, layoutText, ledColor } from "march/led";

// a score panel: two team names and a live score, centered on one 48 × 8 screen
function ScorePanel(props: { home: number; away: number }) {
  const picture = () => {
    const f = ledFrame(48, 8);
    const left = layoutText("EV", { rgb: ledColor("#ffd23f") });
    const score = layoutText(`${props.home}:${props.away}`, { font: "8x8" });
    const right = layoutText("DEP", { rgb: ledColor("#4aa8ff") });
    blit(f, left.frame, 0, 0);
    blit(f, score.frame, Math.floor((48 - score.frame.cols) / 2), 0);
    blit(f, right.frame, 48 - right.frame.cols, 0);
    return f;
  };
  return <LedMatrix frame={picture} pitch={6} label={`Home ${props.home}, away ${props.away}`} />;
}
```

## Sık yapılan hatalar

- `rgb` olarak onaltılık renk metni vermek: `ledColor` ile çevir.
- Satır sonu beklemek: `"\n"` burada satır sonu değildir ("?" olarak çizilir). Satırları `wrapText` ile böl ve her
  birini ayrı yerleştir.
- Hiç değişmeyen bir metni her animasyon karesinde yeniden yerleştirmek: bir kez hesapla.
