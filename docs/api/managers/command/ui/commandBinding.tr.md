`commandBinding(item)`, bir araç çubuğu ya da durum çubuğu öğesini bir komuta bağlar ve bileşenin öğeyi çizmek ve
çalıştırmak için kullandığı reaktif okuyucular kümesini (`label()`, `icon()`, `disabled()`, `run()` vb.) döndürür.
`OverflowToolbar` ve `StatusBar` gibi, `{ command: "doc.save" }` biçiminde öğeler kabul eden çubuk bileşenleri için bir
iç yapı taşıdır. Uygulama kodunda böyle öğeleri o bileşenlere verirsin; kendi çubuk bileşenini yazmıyorsan
`commandBinding`'i nadiren kendin çağırırsın.

## Ne zaman kullanılır

- Öğeleri bir komut adlandırabilen ve parçalarını geçersiz kılabilen bir bileşen yazarken.
- Uygulamada düğmeler için `CommandButton` ya da `CommandToolbar`, menüler için `commandItems()` tercih et.

## Nasıl çalışır

`item`, isteğe bağlı bir `command` (id) ve isteğe bağlı geçersiz kılmalar içeren bir nesnedir: `label`, `icon`,
`shortcut`, `disabled`, `onSelect`. Sonuç komutu her seferinde kayıt defterinden okur (reaktif: sonradan kaydedilen
komut yakalanır) ve şu önceliği uygular: `item`'ın alanları komutunkilerin önüne geçer.

- `label()`: `item.label` (değer ya da fonksiyon), yoksa komutun başlığı, yoksa komut id'si, yoksa `""`.
- `icon()`: `item.icon`, yoksa komutun ikonu.
- `shortcut()`: `item.shortcut`, yoksa komutun kısayolu.
- `disabled()`: `item.disabled` doğruysa ya da `item.command` verilmiş ve komut yok ya da `enabled()` değilse true.
- `hidden()`: öğenin komutu var ama `visible()` değilse (kullanıcının izni yok) true. Eksik komut öğeyi gizlemez; devre
  dışı gösterilir.
- `busy()`: komutun meşgul durumu (komut yoksa false).
- `run()`: `item.onSelect` verilmişse onu, yoksa `command.run()` çağırır; başarısız komut burada hata fırlatmaz.

## Parametreler ve dönüş değeri

- `item`: `{ command?, label?, icon?, shortcut?, disabled?, onSelect? }`.
- Bir `CommandBinding` döndürür: `{ label, icon, shortcut, disabled, hidden, busy, run }`, her biri bir fonksiyon.

## Örnek

```tsx
import { commandBinding } from "march/managers/command/ui";
import { Button } from "march/ui";

// A tiny bar component: each item may name a command and override its label
function Bar(props: { items: { command: string; label?: string }[] }) {
  return (
    <div>
      <For each={() => props.items}>
        {(item) => {
          const b = commandBinding(item());
          return (
            <Button disabled={b.disabled} loading={b.busy} on:click={b.run}>
              {b.label}
            </Button>
          );
        }}
      </For>
    </div>
  );
}
```

## Sık yapılan hatalar

- Komutun ve `onSelect`'in ikisinin de çalışmasını beklemek: `onSelect`, komutun `run`'ının yerine geçer.
- Eksik id verip öğenin kaybolmasını beklemek: öğe görünür kalır, devre dışıdır ve etiketi id'dir.
