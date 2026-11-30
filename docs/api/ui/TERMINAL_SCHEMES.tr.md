`TERMINAL_SCHEMES`, `Terminal`'in iki **sabit renk şemasını**, `dark` ve `light`'ı tutar. Sabit şema sayfanın temasını
izlemez: kendi arka planı, metin rengi, imleci, seçimi ve ANSI terminalinin 16 rengi vardır.

## Ne zaman kullanılır

- `<Terminal scheme="dark" />` ya da `"light"` ile sabit bir görünüm seçiyorsan: terminal bu tabloyu senin yerine okur,
  içe aktarman gerekmez.
- **Birinden başlayıp** birkaç rengi değiştirmek istiyorsan: kendi şema nesnene yay
  (`{ ...TERMINAL_SCHEMES.dark, cursor: "#ff0" }`) ve onu `scheme` olarak ver.
- Renkleri başka bir yerde istiyorsan (paleti gösteren bir belge sayfası, bir ekran görüntüsü aracı).
- Terminalin temayı izlemesini istiyorsan kullanma: `scheme="auto"` (varsayılan) ya da `"surface"`.

## Nasıl çalışır

İki girdili (`as const`), şekli sabit bir nesnedir. Her girdinin şunları vardır:

- `bg`: arka plan; `fg`: varsayılan metin rengi;
- `cursor`: imleç rengi; `selection`: seçimin arka planı (saydamlıklı);
- `colors`: ANSI sırasıyla 16 renk: siyah, kırmızı, yeşil, sarı, mavi, eflatun, camgöbeği, beyaz, sonra bunların parlak
  hâlleri (gri, parlak kırmızı ... parlak beyaz).

`Terminal` bunları kökünde CSS değişkenleri olarak yazar (`--m-term-bg`, `--m-term-fg`, `--m-term-cursor`, `--m-term-sel`,
`--m-term-c0` ... `--m-term-c15`). ANSI kodlarıyla biçimlenen çıktı (`ansi.red(...)`, `\x1b[32m`) rengini `colors`'tan alır;
`[ok] [warn] [err] [info]` etiketleri 2, 3, 1 ve 4 numaralı palet renklerini kullanır. Aynı komut çıktısı bu yüzden iki
şemada da doğru görünür: renkler sabit değer değil, dizindir.

Özel bir şema bir girdiyle aynı biçimdedir (her alan isteğe bağlı): `{ bg?, fg?, cursor?, selection?, colors? }`. Boş
bıraktığın alanlar varsayılan görünüme döner.

## Örnek

```tsx
import { Terminal, Button, TERMINAL_SCHEMES, ansi } from "march/ui";

// A dark terminal with a green cursor and a custom red.
const night = {
  ...TERMINAL_SCHEMES.dark,
  cursor: "#39d353",
  colors: TERMINAL_SCHEMES.dark.colors.map((c, i) => (i === 1 ? "#ff5370" : c)),
};

function Logs() {
  let $scheme: "dark" | "light" = "dark";
  return <div>
    <Button on:click={() => { $scheme = $scheme === "dark" ? "light" : "dark"; }}>Switch</Button>
    {/* a fixed scheme: here the signal flips between two of the table's entries */}
    <Terminal scheme={$scheme} welcome={ansi.green("hello")} />
    <Terminal scheme={night} welcome={ansi.red("custom red")} />
  </div>;
}
```

## Sık yapılan hatalar

- Tabloyu ya da `colors` dizisini değiştirmek: her terminal onları paylaşır. Önce kopyala (yay, `map`).
- 16'dan kısa bir `colors` dizisi vermek: eksik dizinlerin rengi olmaz. 16'sını da ver.
- Şemayı tarayıcının okumadığı bir biçimde yazmak: değerler CSS renkleridir (`#rrggbb`, `rgb()`, `color-mix()`).
