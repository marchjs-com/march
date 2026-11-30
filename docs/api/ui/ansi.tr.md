`ansi`, **`Terminal` çıktısı için renk ve biçim yardımcılarından** oluşan küçük bir araç kutusudur. Her yardımcı bir metni
ANSI kaçış dizisiyle sarar: `ansi.green("bitti")` terminalin yeşil çizdiği `"\x1b[32mbitti\x1b[39m"` döndürür.
`ansi.strip(text)` bu kodları yeniden kaldırır.

## Ne zaman kullanılır

- Bir komut işleyicisi renkli ya da biçimli metin yazdırıyorsa: `io.print(ansi.red("başarısız") + " derleme")`.
- Bir tablo hücresi ya da yardım satırı vurgu istiyorsa (`ansi.cyan(name)`, `ansi.dim(hint)`).
- ANSI kodlu gerçek bir araçtan gelen metni düz metne çevirmek istiyorsan: `ansi.strip(text)`.
- Durum satırı için `io.success / warn / error / info` ya da satır başında bir `[ok]` etiketi daha kısadır.

## Nasıl çalışır

Her yardımcı `(s: string) => string`'dir ve metni bir açma kodu ile eşleşen bir kapama kodu arasına **sarar**; bu yüzden
iç içe kullanılabilir: `ansi.bold("a " + ansi.red("b") + " c")`. Kapama kodu yalnızca o özelliği sıfırlar (renkler `39`,
kalın ve soluk `22`, italik `23`, altı çizili `24` ile); satırın geri kalanı stilini korur.

- Renkler: `black`, `red`, `green`, `yellow`, `blue`, `magenta`, `cyan`, `white`, `gray` ve parlak olanlar `brightRed`,
  `brightGreen`, `brightYellow`, `brightBlue`, `brightMagenta`, `brightCyan`. Bunlar palet **dizinleridir** (30 ile 37 ve 90
  ile 96); gerçek renk terminalin şemasından gelir ve onunla değişir.
- Biçimler: `bold`, `dim`, `italic`, `underline`.
- `strip(s)`: renk ve biçim kodlarını (`ESC [ ... m`) kaldırır ve düz metin döndürür. Diğer kaçış dizilerine dokunmaz.

Terminal kodları sınıflı, biçimli `<span>` elementlerine çevirir; HTML'i hiç ayrıştırmaz, bu yüzden bir metin içindeki her şey
metin olarak görünür. Arka plan renkleri ve sıfırlama (`\x1b[0m`) kodları kendin yazarsan anlaşılır, ama bunlar için
yardımcı yoktur.

## Parametreler

Her yardımcı bir `string` alır (başka değerler için `String(x)` kullan).

## Dönüş değeri

Bir `string`: sarılmış metin (`strip` için: kodsuz metin).

## Örnek

```tsx
import { Terminal, ansi } from "march/ui";

function Build() {
  return <Terminal
    commands={{
      build: async (_a, io) => {
        io.print(`${ansi.bold("build")} ${ansi.dim("started")}`);
        io.print(`${ansi.green("✔")} compiled ${ansi.cyan("42")} files`);
        io.print(ansi.yellow("warning:") + " " + ansi.underline("unused import"));
        // Length of the visible text, without the codes:
        io.print(String(ansi.strip(ansi.red("hello")).length));
      },
    }} />;
}
```

## Sık yapılan hatalar

- İçinde renk kodu olan metnin uzunluğunu ölçmek (`padEnd`, sütun genişlikleri): önce `ansi.strip` ile temizle ya da
  renklendirmeden önce doldur.
- Bir yardımcının terminalin gerçek rengini değiştirmesini beklemek: 1 numaralı palet dizinini (kırmızı) seçer; değeri şemaya
  bağlıdır.
- Kodlu metni başka bir yerde (normal bir `<p>`) yazdırmak: kodlar garip karakterler olarak görünür. `ansi.strip` kullan.
- Yardımcının şablon etiketi değil fonksiyon olduğunu unutmak: `ansi.red` + metin yanlıştır; `ansi.red(text)` çağır.
