`commands`, uygulamanın komut kayıt defterinin dışarıdan görünümüdür: kimliğe göre komut bulmak, hepsini listelemek,
kimlikle çalıştırmak ve klavye kısayolu çakışmalarını denetlemek için. Komutlar `command(spec)` ile yaratılır;
`commands`, uygulamanın geri kalanının onları tek tek nesne tutmadan bulup kullanma yoludur. Komut paleti ve menüler aynı
liste üzerine kuruludur.

## Ne zaman kullanılır

- Bir komutu koddan ya da yalnız kimliğini bilen bir yerden (bağlantı, sunucu mesajı, test) çalıştırmak:
  `commands.run("doc.save")`.
- Kendi menünüzü, araç çubuğunuzu ya da listenizi kayıt defterinden kurmak: `commands.list()`.
- Ayar ekranında ya da testte "şu kısayollar çakışıyor" göstermek: `commands.conflicts()`.
- Komut tanımlamak: `command(spec)`. Biten her çalıştırmaya tepki vermek (geri alma, denetim günlüğü):
  `onCommandRun(fn)`.

## Üyeler

- `get(id)`: `Command` ya da `undefined`.
- `list()`: kayıt sırasıyla tüm komutlar. **Reaktiftir**: ona bağlı liste komut eklendikçe, değiştirildikçe ya da
  kapatıldıkça güncellenir.
- `run(id, ...args)`: komutu çalıştırır. Yoksa promise `March: no command "<id>".` ile reddedilir; bilinen komutta
  `command.run` gibi davranır: sonuç ya da atlandıysa, izin yoksa, uygun değilse veya iptal edildiyse `undefined`.
- `conflicts()`: birden fazla komutun kullandığı kısayollar için `[{ shortcut, ids }]` (normalleştirilip karşılaştırılır;
  `"mod+s"` ile `"Ctrl+S"` Windows'ta çakışır). Reaktif.

## Örnek

```tsx
import { command, commands } from "march/managers";

command({ id: "view.zoomIn", title: "Yakınlaştır", shortcut: "mod+=", run: () => zoom(1.1) });
command({ id: "view.zoomOut", title: "Uzaklaştır", shortcut: "mod+-", run: () => zoom(0.9) });

// A tiny custom menu, always in sync with the registry (only permitted commands shown)
export const ViewMenu = () => (
  <ul>
    <For each={() => commands.list().filter((c) => c.visible())}>
      {(cmd) => (
        <li>
          <button disabled={() => !cmd().enabled()} on:click={() => cmd().run()}>{() => cmd().title()}</button>
        </li>
      )}
    </For>
  </ul>
);

await commands.run("view.zoomIn");   // or from anywhere that only knows the id
```

## Sık yapılan hatalar

- `commands.run("yanlis")` reddedilir: kimlik kullanıcı verisiyse çağrıyı sarın ya da önce `commands.get(id)`'e bakın.
- `commands.list()`'i reaktif kapsam dışında çağırıp güncellenmesini beklemek; bir bağlamanın içinde okuyun.
- Atlanan bir komutun `run`'ını bekleyip `undefined`'ı hata saymak. Yalnızca "hiçbir şey çalışmadı" demektir.
