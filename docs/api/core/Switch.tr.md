`Switch`, birkaç seçenekten **yalnızca birini** gösterir: `when`'i doğru (truthy) olan ilk `<Match>`; hiçbiri değilse
`fallback`. `if / else if / else if / else`'in March karşılığıdır; birkaç durumdan birinde olan ekranlar (yükleniyor, hata,
boş, veri) ya da birçok panelden birinin göründüğü sekmeler için.

## Ne zaman kullanılır

- Üç ya da daha çok birbirini dışlayan dal: `"idle" | "loading" | "error" | "ready"` durumu, geçerli sekme, bir kaydın
  türü.
- Koşullar farklı ifadelerse (`$error`, `!$items.length`, …) ve doğru olan ilki kazanacaksa.
- Tek koşul ve bir "değilse" için: `<If when={…}>…<Else>…</Else></If>`.
- Bir haritadan adıyla *bileşen* seçmek için: `<Dynamic component={…}>`.
- Aynı anda birkaç şey görünecekse ayrı `<If>`'ler.

## Nasıl çalışır

`Switch`, `<Match>` alt öğelerini toplar (içindeki başka şeyler yok sayılır) ve onları bir `computed` içinde **sırayla**
dolaşır; biri doğru çıkana kadar her `when`'i değerlendirir. Yalnızca kazananın *sırasını* izler: dal, başka bir
`<Match>` kazandığında yeniden kurulur; kazananın kendi değeri değişince kurulmaz. Kazanan değişince eski dal atılır
(dinleyicileri, effect'leri ve çocukları temizlenir) ve yenisi yaratılır; hiçbiri kazanmazsa `fallback` gösterilir.

- Bir `<Match>`'in çocukları tembeldir: yalnızca o Match kazanınca yaratılır; kaybeden dal hiçbir şey yapmaz ve bir dal
  her kazanışında baştan yaratılır (durum korunmaz).
- `when` düz değer, sinyal ya da değeri döndüren fonksiyon olabilir. Dal içinde okunan sinyaller içeriği canlı tutar; dalın
  kendisi yalnızca başka bir Match kazandığında yeniden kurulur.
- DOM'da yalnızca etkin dal bulunur.

## Prop'lar

- `fallback`: hiçbir `<Match>` doğru olmadığında gösterilen içerik (düğüm, metin ya da onu döndüren fonksiyon). İsteğe
  bağlı; yoksa hiçbir şey çizilmez.
- `children`: öncelik sırasıyla `<Match when>…</Match>` dalları.
- `<Match when>`: koşul (değer, sinyal ya da fonksiyon). `children` o dalın içeriğidir.

## Örnek

```tsx
import { Switch, Match, For } from "march";
import { Spinner } from "march/ui";

function Inbox() {
  let $status: "loading" | "error" | "ready" = "loading";
  let $mails: { id: number; subject: string }[] = [];
  return <Switch fallback={<p>Nothing selected.</p>}>
    <Match when={$status === "loading"}><Spinner /></Match>
    <Match when={$status === "error"}><p role="alert">Could not load mail.</p></Match>
    <Match when={$mails.length > 0}>
      <ul><For each={$mails} key="id">{(m) => <li>{m().subject}</li>}</For></ul>
    </Match>
  </Switch>;
}
```

## Sık yapılan hatalar

- Bir Match'in değerinin değişmesiyle içeriğinin yenilenmesini beklemek: yalnızca *kazanan sıra* değişince yeniden kurulur.
  Sinyali içerikte oku.
- `Switch`'in içine doğrudan `<Match>` olmayan düz bir öğe koymak: yok sayılır.
- Sıra: daha özel koşulu öne koy; sonrakiler de doğru olsa bile doğru olan ilk kazanır.
- Bir dalda durum tutup başka dala gidip dönünce kalmasını beklemek: dal atılır ve baştan kurulur.
