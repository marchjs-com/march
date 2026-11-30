`pickCommands(pick)`, kayıtlı komutlardan kimliğe, gruba ya da kendi süzgecine göre seçilmiş tepkisel bir liste döndürür.
Araç çubuğu, menü ya da bağlam menüsünün komutları kopyalamadan "şunları göster" demesinin yoludur: girdiler komut
paletindekiyle aynı nesnelerdir, dolayısıyla yetki, meşgul durumu ve kısayol ortaktır.

## Ne zaman kullanılır

- Sabit komut kümeli bir araç çubuğu: `pickCommands(["doc.save", "doc.undo"])`.
- Bir grubun tamamı için menü: `pickCommands({ group: "File" })`.
- Özel seçim: `pickCommands((c) => c.spec.danger === true)`.
- Arayüz olmadan kimlikle komut çalıştırmak için `commands.run("doc.save")` kullan.

## Parametreler

`pick` şunlardan biridir:

- kimlik dizisi: sonuç senin sıranı korur; kayıtlı olmayan ya da yetkisiz kimlikleri sessizce atlar;
- `{ group }`: `spec.group` değeri bu metne tam eşit olan, yetkili her komut, kayıt sırasıyla;
- `(command) => boolean` fonksiyonu: yetkili komutlara kayıt sırasıyla uygulanır.

## Dönüş değeri

`() => Command[]` döndüren bir erişimci; ek olarak izlemeden okuyan `.peek()` vardır. Tepkiseldir: komut eklenince,
kaldırılınca ya da yetki değişince onu okuyan her şey yeniden çalışır.

## Nasıl çalışır

Liste, `commands.list()`'in `visible()` ile süzülmüş halinden başlar; yani kullanıcının çalıştıramayacağı (`can` başarısız)
komutlar listede hiç yoktur. `when`'e bakmaz: yalnızca şu an kullanılamayan bir komut listede kalır ve ondan kurulan
düğme ya da menü öğesi `command.enabled()` sayesinde devre dışı görünür.

## Örnek

```tsx
import { pickCommands, command } from "march/managers";

command({ id: "doc.save", title: "Save", group: "File", shortcut: "mod+s", run: async () => {} });
command({ id: "doc.print", title: "Print", group: "File", run: () => window.print() });

export function FileBar() {
  const items = pickCommands({ group: "File" });
  return (
    <div role="toolbar">
      <For each={items}>
        {(c) => <button on:click={() => c().run()} disabled={!c().enabled()}>{c().title()}</button>}
      </For>
    </div>
  );
}
```

## Sık yapılan hatalar

- Çalıştıramayacağın komutların devre dışı görünmesini beklemek: tamamen gizlenirler.
- Seçimi her çizimde değişecek biçimde satır içi vermek: seçimi bir kez oluştur.
- Sonucu değer gibi kullanmak (`items.length`): çağır, `items()`.
