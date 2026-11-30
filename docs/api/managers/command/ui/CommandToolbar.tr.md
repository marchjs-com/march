`CommandToolbar`, komut kayıt defterinden seçilen komutlar için komut başına bir düğme çizen bir düğme grubudur. Düğmeleri
elle listelemek yerine hangi komutların çubukta olacağını (id, grup ya da filtre ile) söylersin, araç çubuğu her biri
için bir `CommandButton` kurar. Liste reaktif olduğundan sonradan kaydedilen komut ortaya çıkar, kullanıcının çalıştırma
izni olmayan komut ise dışarıda kalır.

## Ne zaman kullanılır

- Eylemleri zaten komut olan bir editör ya da sayfa araç çubuğu: Kaydet, Geri al, Yinele, Paylaş.
- Komutlar eklendikçe bir grubu (`{ group: "Edit" }`) izlemesi gereken çubuk.
- Tek komut için `CommandButton`. Menü içindeki girdiler için `commandItems()`. Fazla öğeleri taşma menüsüne toplayan
  araç çubuğu için `commandBinding()` ile `OverflowToolbar` kullan.

## Nasıl çalışır

Reaktif ve kullanıcının göremeyeceği komutları zaten ayıklayan `pickCommands(pick)`'i okur, sonra komut başına bir
`CommandButton` içeren bir `ButtonGroup` (etiketli düğme grubu) çizer; `size` ve `iconOnly`'yi aktarır. Her düğme kendi
meşgul, devre dışı ve araç ipucu davranışını korur. Grubun `aria-label`'ı `label`'dır; vermezsen çevrilmiş "Toolbar"
sözcüğüdür.

`pick` şunlardan biri olabilir:

- id dizisi: düğmeler bu sırayla çıkar; kayıtlı olmayan (ya da izinsiz) id'ler atlanır;
- `{ group: "Edit" }`: `group`'u o ad olan görünür her komut, kayıt sırasıyla;
- `(command) => boolean` fonksiyonu: tüm görünür komutlar üzerinde bir filtre.

## Prop'lar

- `pick` (zorunlu): hangi komutlar, yukarıdaki gibi.
- `label` (string, varsayılan `"Toolbar"`, çevrilir): araç çubuğunun `aria-label`'ı.
- `iconOnly` (boolean, varsayılan false): yalnız ikonları göster; başlıklar araç ipucu ve erişilebilir ad olur.
- `size` (`"sm" | "md" | "lg"`, varsayılan `"sm"`): düğme boyutu.

## Örnek

```tsx
import { CommandToolbar } from "march/managers/command/ui";

function EditorBar() {
  return (
    <div>
      {/* Fixed order, icons with tooltips like "Save (Ctrl+S)" */}
      <CommandToolbar pick={["doc.save", "edit.undo", "edit.redo"]} iconOnly label="Document" />

      {/* Everything registered in the "Format" group, with text labels */}
      <CommandToolbar pick={{ group: "Format" }} size="md" />

      {/* A filter: only the danger commands */}
      <CommandToolbar pick={(c) => !!c.spec.danger} />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Grup, gerçek düğmelerden oluşan etiketli bir araç çubuğu olarak sunulur; Tab her birine ulaşır, Enter ya da Space
etkinleştirir. Sayfada birden çok çubuk varsa anlamlı bir `label` ver. Kısayollar araç ipuçlarında gösterilir ama
yalnız `bindCommandKeys()` sonrasında etkindir.

## Sık yapılan hatalar

- Id listesi verip eksik bir komutun boşluk ya da hata bırakacağını sanmak: sessizce atlanır.
- İkonu olmayan komutlarla `iconOnly` kullanmak: ikonsuz ikon düğmesi boştur; komutlara `icon` ver.
- `pick`'i her çizimde yeni satır içi fonksiyonla yeniden kurmak: çalışır ama her seferinde yeniden filtreler; liste
  uzunsa filtreyi sabit tut.
