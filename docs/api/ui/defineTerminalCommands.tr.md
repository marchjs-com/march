`defineTerminalCommands(commands)`, komutları **sayfadaki her `Terminal` için** tek seferde kaydeder ve onları yeniden
çıkaran bir fonksiyon döndürür. Bir eklentinin ya da başka bir paketin, hangi terminallerin var olduğunu ve ne zaman
oluşturulduklarını bilmeden komut (`git`, `theme`, `docs`) eklemesinin yoludur.

## Ne zaman kullanılır

- Bir paket ya da eklenti uygulamadaki her terminale komut sunmalı: bir kez kaydet; var olan ve sonradan oluşan her terminal
  onları çalıştırabilir ve `help`'te listeler.
- Bir komutun hem oyun alanı terminalinde **hem de** başka yerdeki bir terminal penceresinde olmasını istiyorsan.
- Yalnızca tek bir terminale ait komutlar için: onları o terminalin `commands` prop'una koy ya da API'sindeki
  `term.register(name, cmd)`'ı kullan.

## Nasıl çalışır

Fonksiyon her girdiyi sayfa genelinde bir genel komutlar haritasına yazar. Terminal komut tablosunu ihtiyaç olunca kurar
(bir satır çalışırken, `help` gösterilirken, Tab'a basılınca), şu sırayla: yerleşikler (`help`, `clear`, `history`), sonra
genel komutlar, sonra terminalin kendi `commands`'i. Sonraki ad öncekinin yerini alır; yani **terminalin kendi komutu genel
olanı, genel komut yerleşiği yener**. Zaten var olan terminaller yeni genel komutları bir sonraki kullanımda görür; yeniden
çizim gerekmez.

Döndürülen fonksiyon yalnızca **bu çağrının eklediği** komutları ve yalnızca hâlâ kayıtlı olanları kaldırır (senden sonra biri
aynı adı kaydettiyse onunki kalır). Eklentin kaldırılınca çağır. Aynı adla yeniden `defineTerminalCommands` çağırmak eski komutun
yerini alır.

Komut, terminalin `commands`'indekiyle aynıdır: `(parsed, io) => any` biçiminde bir fonksiyon ya da `desc`, `args`, `options`,
`sub`, `run` ve `hidden` içeren bir tanım.

## Parametreler

- `cmds` (`Record<string, TerminalCommand>`): komut adından komuta.

## Dönüş değeri

`() => void`: bu çağrının kaydettiği komutları kaldırır.

## Örnek

```tsx
import { Terminal, defineTerminalCommands, definePlugin, ansi } from "march/ui";

// A plugin that adds a "theme" command to every terminal while it is active.
const themePlugin = definePlugin({
  id: "my.theme-command",
  activate(ctx) {
    const remove = defineTerminalCommands({
      theme: {
        desc: "Switch the page theme",
        args: [{ name: "name", required: true, choices: ["light", "dark"] }],
        run: (a, io) => {
          document.documentElement.dataset.theme = String(a.args.name);
          io.success(`theme is ${ansi.bold(String(a.args.name))}`);
        },
      },
    });
    ctx.onDispose(remove); // the command goes away with the plugin
  },
});

// Any terminal now knows "theme" (type help to see it):
<Terminal prompt="$ " welcome="[info] try: theme dark" />
```

## Sık yapılan hatalar

- Komutların `builtins={false}` olan bir terminalde görünmesini beklemek: o seçenek yalnızca yerleşikleri kaldırır; genel komutlar
  yine geçerlidir.
- Bir terminalin kendi `commands`'inde zaten kullanılan bir adı kaydetmek: terminalin kendi komutu kazanır.
- Döndürülen kaldırıcıyı hiç çağırmamak: eklentin ya da sayfa bölümün gittikten sonra komutlar kalır.
- Tek bir terminalin durumu için kullanmak (geçerli klasör gibi): genel komutlar tüm terminallerce paylaşılır; o durumu terminal
  başına tut.
