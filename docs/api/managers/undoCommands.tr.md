`undoCommands()` komut kayıt defterine iki komut, `edit.undo` ve `edit.redo`, kaydeder ve onları uygulamanın geri alma
yığınına bağlar. Kaydedildikten sonra komut paletinde, `commandItems()` ile kurulan menülerde, `CommandToolbar` ile kurulan
araç çubuklarında görünürler ve `bindCommandKeys()` sonrasında kısayollarına (`mod+z` ve `mod+shift+z`) yanıt verirler.
Geri alma yöneticisini de başlatır; kayıt bu çağrıyla başlar.

## Ne zaman kullanılır

- Düğmeleri ve etkin durumlarını kendin yazmadan menüde, paletta ya da araç çubuğunda geri al / yinele istiyorsun.
- Kısayolların uygulamanın komut sistemini izlemesini istiyorsun (listelemek, yeniden bağlamak ve göstermek için tek yer).
- Kendi düğmen için doğrudan `undoStack().undo()` da çağırabilirsin.

## Nasıl çalışır

`[geriAlKomutu, yineleKomutu]` döndürür; ikisi de `command()` ile yapılır, dolayısıyla geçerli sahibe aittir ve o
kapatılınca kayıttan kalkar. Uygulama kabuğunda bir kez çağır. Her komut:

- `edit.undo`: başlığı `Undo: <en yeni adımın etiketi>` ya da yalnız `Undo` (March i18n ile çevrilir); `when` değeri
  `canUndo()` olduğundan geri alınacak bir şey yoksa devre dışıdır; `undo()` çalıştırır.
- `edit.redo`: aynısı, yinelenecek sıradaki adım ve `canRedo()` ile.

`group` (varsayılan `"Edit"`), menü ve paletlerin onları listelediği grup adıdır. Başlıklar reaktiftir; bu yüzden
`edit.undo` için bir `CommandButton` neyi geri alacağını her zaman gösterir.

## Parametreler ve dönüş değeri

- `group` (string, varsayılan `"Edit"`): komut grubu.
- İki `Command` nesnesini döndürür, sırayla geri al, yinele.

## Örnek

```tsx
import { undoCommands, undoStack } from "march/managers";
import { Menu } from "march/ui";
import { commandItems, bindCommandKeys, CommandToolbar } from "march/managers/command/ui";

function EditorShell() {
  undoCommands("Edit");   // register edit.undo / edit.redo
  bindCommandKeys();      // make mod+z and mod+shift+z work

  // A step recorded by hand; the toolbar buttons enable themselves
  undoStack().push({ label: "Bold", undo: () => {}, redo: () => {} });

  return (
    <div>
      <Menu label="Edit" items={commandItems({ group: "Edit" })} />
      <CommandToolbar pick={["edit.undo", "edit.redo"]} iconOnly />
    </div>
  );
}
```

## Sık yapılan hatalar

- Sık yeniden çizilen ya da birden çok bileşende çağırmak: ikinci çağrı aynı id'li komutların yerine geçer; kabuk
  düzeyinde bir kez çağır.
- `bindCommandKeys()` olmadan kısayol beklemek: bir komutu kaydetmek klavyeyi kendiliğinden dinlemez.
- Ayrı bir `undoHistory()` kullanıp bu komutların onu süreceğini sanmak: yalnız uygulamanın `undoStack()`'ini sürerler.
