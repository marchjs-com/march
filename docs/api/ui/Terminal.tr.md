`Terminal`, **sayfanın içindeki bir komut satırıdır**: kişi bir komut yazar, Enter'a basar ve senin işleyicin altına renkli
metin, tablo, ilerleme çubuğu ya da herhangi bir March bileşeni yazdırır. Bir oyun alanı konsolu, geliştirici aracı, yönetim
paneli ya da ürün demosu için kullan. Gerçek bir kabuk değildir: yalnızca **senin** tanımladığın komutları çalıştırır.

## Ne zaman kullanılır

- Verdiğin komutların (`deploy staging`, `user add Ada`) çalıştırıldığı bir konsol.
- Uygulamanın yazdığı salt okunur bir kayıt (derleme çıktısı, bir sunucunun satırları): `readonly` ver.
- Bir REPL: komut olmayan her satırı değerlendiren bir `fallback` ver.
- Taşınabilir bir pencerede terminal: **TerminalWindow**.
- Sohbet ya da form benzeri girdi için normal girişler kullan; terminal metin komutları içindir.

## Nasıl çalışır

`Terminal` bir kez çalışır ve elementini döndürür. Kayan bir çıktı alanı, giriş satırı (istem, alan ve kendi yanıp sönen
imleci) ve bir geçmiş tutar.

- **Komutlar**, addan bir fonksiyona `(parsed, io) => …` ya da bir tanıma eşleyen haritadır: `desc`, türlü `args`, `options`,
  `sub` (alt komutlar) ve `run`. Satır sözcüklere bölünür (`tokenizeCommand`: tırnaklar boşluğu korur, `\` kaçırır), sonra
  tanıma göre denetlenir (`parseArgs`). Eksik ya da yanlış değer çalıştırmak yerine okunur bir hata ve kullanım satırı
  yazdırır. `run`'ı olmayan tanım kullanımını ve alt komut adlarını yazdırır.
- **Yerleşikler**: `help [komut]`, `clear` (Ctrl+L) ve `history`. `defineTerminalCommands` ile kaydedilen komutlar sayfadaki
  her terminalde vardır. Adlar çakışırsa senin `commands`'in ikisine de baskındır. `builtins={false}` yerleşikleri kaldırır.
- **İşleyiciler** eşzamansız olabilir. Biri çalışırken terminal "meşguldür" (yeni Enter yok sayılır). **Ctrl+C** iptal eder:
  `io.signal` iptal edilmiş olur, bir `^C` satırı yazılır ve yapıştırılmış çok satırlı blok durur. İşleyicinin fırlattığı hata
  kırmızıyla yazılır (iptal edilmediyse).
- **`io`**, işleyicinin yazdırdığı araçtır: `print(text, { tone, color, bold })` (ANSI kodları, satır başında `[ok] [warn]
  [err] [info]` etiketleri ya da herhangi bir düğüm), `success / warn / error / info`, `link(text, href)`,
  `table(rows, columns?)`, `json(value, open?)`, `progress(label)` (`set(fraction)`, `done`, `fail` döndürür),
  `spinner(label)` (`done`, `fail`), `clear()`, `signal` ve `term` (terminal API'si). Hiç HTML ayrıştırılmaz; bu yüzden çıktı
  katı bir CSP altında güvenlidir.
- **Giriş tuşları**: Enter çalıştırır; ↑ ↓ geçmişte gezer; Ctrl+R geçmişte arar; Tab komut adlarını, alt komutları,
  `choices` değerlerini ve `--option`'ları tamamlar; Ctrl+C iptal eder; Ctrl+L temizler; Ctrl+U satırı siler; Home / End
  gezinir. Birkaç satır yapıştırmak onları sırayla çalıştırır.
- **Geçmiş** son 500 satırı tutar; `persist="demo"` ile localStorage'da `m.term.demo` altında saklanır. Çıktı en çok
  `maxLines` (varsayılan 2000) satır tutar; eskiler atılır.
- **Kaydırma**, en yeni satırları okurken dibi izler; bir yanıt sonradan büyüse de (tablo, ilerleme çubuğu). Yukarı kaydırırsan
  dibe dönene ya da bir komut çalıştırana kadar izlemeyi bırakır.
- **Görünüm**: `scheme` (`"auto"` varsayılan: temanın renginden tonlanan çok koyu kömür; `"surface"`: sayfanın kendi
  yüzeyleri; `"dark"`, `"light"` ya da kendi `{ bg, fg, cursor, selection, colors }`'ın), `background` (herhangi bir CSS
  rengi; metin rengi karşıtlık için uyar), `cursor` (`"bar"` varsayılan, `"block"`, `"underline"`), `font`, `height`
  (varsayılan `22rem`), `blink` (varsayılan `true`). `scheme` ve `background` sinyal alır ve canlı yeniden biçimlenir.

## Prop'lar

`commands`, `prompt` (varsayılan `"$ "`, sinyal alır), `readonly`, `welcome` (bir satır ya da liste, ilk yazılır), `persist`,
`scheme`, `background`, `cursor`, `font`, `maxLines`, `height`, `label` (çıktının erişilebilir adı), `blink`, `builtins`,
`fallback(line, io)`, `labels` (`command`, `historySearch`, `notFound(name)`), `class` ve `ref` (terminal API'sini alır).

**Terminal API'si** (`ref`): `exec(line)`, `print(text, opts)`, `clear()`, `register(name, command)` (kaldırıcı döndürür),
`history()`, `focus()` ve `cancel()` (Ctrl+C gibi).

## Örnek

```tsx
import { Terminal, ansi } from "march/ui";

function Console(props: { users: { name: string; role: string }[] }) {
  return <Terminal
    prompt="app$ " welcome="[info] type help" persist="demo" height="18rem"
    commands={{
      echo: (a, io) => io.print(a.rest.join(" ")),
      deploy: {
        desc: "Deploy to an environment",
        args: [{ name: "env", required: true, choices: ["staging", "prod"] }],
        options: { force: { alias: "f", desc: "Skip the confirmation" } },
        run: async (a, io) => {
          const bar = io.progress(`Uploading to ${a.args.env}`);
          for (let i = 1; i <= 10; i++) {
            if (io.signal.aborted) return; // Ctrl+C
            await new Promise((r) => setTimeout(r, 100));
            bar.set(i / 10);
          }
          bar.done();
          io.success(`Live on ${ansi.bold(String(a.args.env))}`);
        },
      },
      users: { desc: "List users", run: (_a, io) => io.table(props.users) },
    }}
    ref={(term) => term.exec("help")} />;
}
```

## Erişilebilirlik ve klavye

Çıktı `role="log"` ve `aria-live="polite"` taşır ve erişilebilir bir adı vardır (`label`); yeni satırlar duyurulur. Giriş,
adı `labels.command` olan gerçek bir metin alanıdır; istem ve çizilen imleç yardımcı teknolojiden gizlidir. Terminal her
zaman soldan sağadır (`dir="ltr"`). Her şey tasarım gereği yalnızca klavyeyle çalışır; terminale tıklamak, metin seçili
değilse girişe odaklanır.

## Sık yapılan hatalar

- `commands`'in reaktif olmasını beklemek: bir kez okunur. Sonradan eklemek ya da kaldırmak için `term.register(name, cmd)`
  (kaldırıcı döndürür) ya da `defineTerminalCommands` kullan.
- HTML metni yazdırıp biçimlendirme beklemek: ANSI kodlarını (`ansi.green(...)`) kullan ya da bir düğüm ver.
- `io.signal`'a hiç bakmayan uzun bir işleyici yazmak: Ctrl+C onu durduramaz.
- Yerleşiklerin dilini düzenleyerek değiştirmeyi beklemek: yerleşik komut açıklamaları İngilizce kaynak metindir ve sayfa
  dilinde gösterilir (Türkçe karşılıkları vardır). Kendi `help` / `clear` komutlarını yalnız söylediklerini değiştirmek için ver.
- İki terminalde ortak bir `persist` adı kullanmak: tek bir geçmişi paylaşırlar.
