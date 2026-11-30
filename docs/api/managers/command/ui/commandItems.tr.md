`commandItems(pick, args?)`, bir menünün `items` değerini komut kayıt defterinden kurar. Hangi komutları istediğini
(id listesi, grup ya da filtre) söylersin, menü girdilerini döndüren bir fonksiyon alırsın; menü onu reaktif çağırır,
yani sonradan kaydedilen komutlar görünür, başlıklar güncel kalır, komutlar kullanılamaz oldukça girdiler soluklaşır ya da
kaybolur.

## Ne zaman kullanılır

- Girdileri komut olan bir `Menu` (ya da bağlam menüsü ya da `MenuItemSpec[]` alan her bileşen): Dosya menüsü, Düzen
  menüsü, bir satırın eylemleri.
- Eklentiler ya da tembel modüller aynı gruba daha fazla komut kaydettikçe büyümesi gereken menü.
- Tek girdi için `commandMenuItem()`. Araç çubuğu için `CommandToolbar` kullan.

## Nasıl çalışır

`pickCommands(pick)`, kullanıcının görebileceği komutlardan reaktif bir liste yapar (`can` denetimini geçemeyenler zaten
dışarıdadır). `commandItems`, `() => list().map((c) => commandMenuItem(c, args))` döndürür; kayıt defteri her
değiştiğinde yeniden eşler. Dönen fonksiyonu doğrudan `items`'a ver; kendin çağırma, yoksa reaktiflik kaybolur.

`pick`, `CommandToolbar`'dakiyle aynıdır: id dizisi (o sırayla; bilinmeyen id atlanır), `{ group: "File" }` (grubu o ad
olan komutlar, kayıt sırasıyla) ya da filtre fonksiyonu.

Her girdi komutunun etiketini, ikonunu, kısayolunu, `danger` görünümünü, `disabled` ve `hidden` durumunu alır ve
seçilince onu çalıştırır. `args` listedeki her komuta, `run`'a ve etkinlik denetimine verilir; menü bir tablo satırı gibi
belirli bir öğeye aitse kullan.

## Parametreler ve dönüş değeri

- `pick` (`CommandPick`): id'ler, `{ group }` ya da `(command) => boolean`.
- `args` (unknown[], varsayılan `[]`): her komutun aldığı argümanlar.
- `() => MenuItemSpec[]` döndürür.

## Örnek

```tsx
import { Menu } from "march/ui";
import { command } from "march/managers/command";
import { commandItems } from "march/managers/command/ui";

command({ id: "row.open", title: "Open", group: "Row", run: (row: Row) => openRow(row) });
command({ id: "row.delete", title: "Delete", group: "Row", danger: true, run: (row: Row) => removeRow(row) });

function RowActions(props: { row: Row }) {
  // Both commands receive props.row as their argument
  return <Menu label="Actions" items={commandItems({ group: "Row" }, [props.row])} />;
}
```

## Sık yapılan hatalar

- Sonucu çağırmak (`items={commandItems(...)()}`): listeyi dondurur. Fonksiyonu ver.
- `args`'ın bir sinyali izlemesini beklemek: `commandItems` çağrıldığında sabitlenir; öğenin bilindiği yerde (satır
  bileşeninin içinde) kur, yukarıdaki gibi.
- Sonucu bir kez yayarak komut olmayan girdileri karıştırmak: diziyi `items={() => [...]}` içinde kur ve dönen fonksiyonu
  orada çağır; böylece liste reaktif kalır.
