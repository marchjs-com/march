`commandMenuItem(command, args?)`, tek bir komutu `Menu` ve benzeri bileşenler için bir menü girdisine (`MenuItemSpec`)
çevirir. Girdi komutun başlığını, ikonunu ve kısayolunu gösterir, komut çalışamıyorsa soluklaşır, kullanıcının izni yoksa
gizlenir ve seçilince komutu çalıştırır. `commandItems()`'ın altındaki tek komutluk yapı taşıdır.

## Ne zaman kullanılır

- Menüyü elle kuruyorsun ve bir iki girdinin sıradan öğelerle karışık komut olmasını istiyorsun.
- Dönüştürdükten sonra tek bir girdiyi ayarlaman gerekiyor (`divider` eklemek, etiketi değiştirmek).
- Bir grup ya da komut listesinin tamamı için `commandItems()`. Araç çubuğu düğmesi için `CommandButton` kullan.

## Nasıl çalışır

Bir `Command` nesnesi alır (`command()`'ın döndürdüğü ya da `commands.list()`'ten biri) ve menünün reaktif okuduğu
fonksiyon ya da değerlerden oluşan düz bir nesne döndürür:

- `label`: `() => command.title()`; "Undo: Rename" gibi değişen başlık yerinde güncellenir;
- `icon`: komutun `icon`'u; `shortcut` yalnız komutun kısayolu varsa, etiketin yanında ipucu olarak gösterilir;
- `danger`: yalnız `danger` komut için true;
- `disabled`: `() => !command.enabled(...args)` (`when` denetimi, meşgul durumu);
- `hidden`: `() => !command.visible()` (`can` izni);
- `onSelect`: `command.run(...)` çalıştırır. Menünün seçim anında verdiği argümanlar önceliklidir; menü vermezse
  `commandMenuItem`'a verdiğin `args` kullanılır. Reddedilen komut burada yutulur; hatayı komut kendisi bildirir.

Kısayol metni yalnızca bir etikettir. Tuşun kendisini `bindCommandKeys()` bağlar.

## Parametreler ve dönüş değeri

- `c` (`Command`): gösterilecek komut.
- `args` (unknown[], varsayılan `[]`): `run` ve `enabled` için argümanlar.
- Bir `MenuItemSpec` döndürür.

## Örnek

```tsx
import { Menu } from "march/ui";
import { commands } from "march/managers/command";
import { commandMenuItem } from "march/managers/command/ui";

function FileMenu() {
  const save = commands.list().find((c) => c.id === "doc.save")!;
  return (
    <Menu
      label="File"
      items={() => [
        commandMenuItem(save),
        { label: "Print…", onSelect: () => window.print() }, // an ordinary entry next to it
      ]}
    />
  );
}
```

## Sık yapılan hatalar

- Komutu, kaydedilmeden önce modül yüklenirken dönüştürmek: tembel ara ya da kayıt defterini izleyen `commandItems()`
  kullan.
- `args`'ın yeniden okunmasını beklemek: `commandMenuItem` çağrıldığında sabitlenir; değiştirmek için girdiyi yeniden kur.
