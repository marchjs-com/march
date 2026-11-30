`wrapText(text, cols, options?)` metni, piksel yazı tipiyle çizildiğinde her biri `cols` LED'e sığan satırlara böler.
LED ekranları dardır; bir cümle nadiren tek satıra sığar. wrapText sana art arda (sayfa sayfa) ya da alt alta (çok
satırlı tabela, dikey kayma) göstereceğin satırları verir. LedBoard da azaltılmış hareketteki sayfaları ve yukarı ya da
aşağı kayan metin için bunu kullanır.

## Ne zaman kullanılır

- Uzun bir mesajı küçük bir ekranda yatay kaydırma olmadan göstermek: **wrapText** ile böl, sonra satırları sayfa
  olarak göster ya da `layoutText` ile bir LedMatrix üzerinde alt alta diz.
- Kendiliğinden kayması ya da sayfalanması gereken metin: **LedBoard** bunu zaten yapar (`direction="up"` ya da
  azaltılmış hareket).
- Çok uzun olabilecek tek bir satır: `textWidth` ile kontrol et.

## Nasıl çalışır

- Metindeki `"\n"` her zaman yeni bir satır başlatır (boş satır boş kalır).
- Paragraf içinde sözcükler boşluklardan ayrılır ve satır `cols` içinde kaldıkça mevcut satıra eklenir (`textWidth`
  ve senin `options` değerlerinle ölçülür). Art arda boşluklar tek sayılır.
- Tek başına `cols`'tan geniş bir sözcük, grafem sınırlarından sığan parçalara kesilir (bir `:emoji:` belirteci asla
  bölünmez). Tek başına `cols`'tan geniş bir glif kendi satırını alır; yani çağrı her zaman biter.
- Her satır tam bir yerleşimle ölçülür; yani bölmek bedava değildir: her karede değil, metin değiştiğinde bir kez böl.

## Parametreler

- `text` — bölünecek metin.
- `cols` — LED cinsinden en büyük satır genişliği (ölçekli bir LedBoard'da: pano sütunları ÷ ölçek).
- `options` — `layoutText` ile aynı (`font`, `spacing`, `space`): çizerken kullanacağını ver.

## Dönüş değeri

Sırayla satır dizelerinden oluşan bir dizi. Satırlar `:emoji:` belirteçlerini korur.

## Örnek

```tsx
import { onCleanup } from "march";
import { PixelFont, wrapText } from "march/led";

// a 40-LED notice that shows a long message page by page, every 2 seconds
function Notice(props: { message: string }) {
  let $page = 0;
  const pages = () => wrapText(props.message, 38);         // 40 minus PixelFont's 1-LED margins
  const id = setInterval(() => { $page = ($page + 1) % pages().length; }, 2000);
  onCleanup(() => clearInterval(id));
  return <PixelFont text={pages()[$page] ?? ""} cols={40} align="start" color="amber"
    label={props.message} />;
}
```

## Sık yapılan hatalar

- Tek bir karakterden dar bir `cols` ("5x7"de 5 LED, "8x8"de 6, emoji için 8'e kadar): o karakter kendi satırını alır ve
  ekrandan geniş kalır (`wrapText("M", 3)` `["M"]` döndürür). Her satırın sığması için `cols`'u 8 ya da daha büyük tut.
- Bir yazı tipiyle ölçüp başka biriyle çizmek: ikisine de aynı `options`'ı ver.
- Her animasyon karesinde çalışan bir fonksiyonun içinde bölmek: satırları metin değiştiğinde hesapla.
