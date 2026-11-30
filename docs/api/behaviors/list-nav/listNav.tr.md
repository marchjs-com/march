`listNav(options)`, **aktif-alt-öğe (active-descendant) deseni** için bir `keydown` işleyicisi kurar: klavye odağı
bir metin alanında kalırken altındaki seçenek listesi (combobox, aramalı seçim, komut paleti) her seferinde bir
seçeneği vurgular. Oklar vurguyu taşır, Enter seçer, alan kullanıcının yazdığını almaya devam eder. Alanın `keydown`'ından
çağırdığınız bir fonksiyon döndürür; tuşu kullandıysa `true` döner.

## Ne zaman kullanılır

- Açılır listeli ve `aria-activedescendant` kullanan arama ya da combobox alanı: **listNav()**.
- Gerçek odağı sırayla alan düğmeler ya da sekmeler: `rovingFocus()`.
- Kendi ızgaranız için yalnız indeks hesabı: `moveCursor()`.

## Nasıl çalışır

Veri ve vurgu sinyali sizindir; `listNav` yalnızca tuşları çevirir:

- `count()` — şu anki seçenek sayısı.
- `active` — vurgulanan indeksi tutan sinyal, `-1` hiçbiri. İşleyici onu yazar (`active.set(i)`).
- `onPick(i)` — vurgulanan seçenekte Enter.
- `isOpen()` — listenin açık olup olmadığı (varsayılan: hep açık). `onOpen()` — kapalıyken ArrowUp / ArrowDown için
  çağrılır; ilk ok basışı listeyi açar.
- `loop` — son seçenekte ArrowDown ilkine, ilkinde ArrowUp sonuncusuna gider (varsayılan true).
- `page` — Page Up / Down başına seçenek (varsayılan 10).
- `onMove(i)` — her hareketten sonra; seçeneği görünüme kaydırmak ya da duyurmak için.

Tuş tuş: ArrowDown / ArrowUp hareket ettirir ("hiçbiri"nden ArrowDown ilk, ArrowUp son seçeneği seçer);
PageUp / PageDown `page` kadar atlar; **Home / End yalnız Ctrl ya da Cmd ile çalışır** (onlarsız bu tuşlar alandaki metin
imlecini taşır, bu yüzden dokunulmaz ve `false` döner); Enter, bir seçenek vurguluysa `onPick` çağırır, değilse form
gönderilebilsin diye `false` döner; başka her tuş `false` döndürür. Bir tuşu işlerse `preventDefault()` çağırır.

## Örnek

```tsx
import { signal } from "march";
import { listNav } from "march/behaviors/list-nav";

function Picker(props: { items: string[]; onChoose: (s: string) => void }) {
  let $open = false;
  const active = signal(-1);              // listNav reads and writes this signal
  const onKey = listNav({
    count: () => props.items.length,
    active,
    isOpen: () => $open,
    onOpen: () => { $open = true; },
    onPick: (i) => { props.onChoose(props.items[i]!); $open = false; },
    onMove: (i) => document.getElementById(`opt-${i}`)?.scrollIntoView({ block: "nearest" }),
  });
  return <div>
    <input role="combobox" aria-expanded={$open} aria-activedescendant={active() >= 0 ? `opt-${active()}` : undefined}
      on:keydown={(e) => { if (onKey(e)) return; if (e.key === "Escape") $open = false; }} />
    <If when={$open}>
      <ul role="listbox">
        <For each={props.items}>{(item, i) => <li id={`opt-${i()}`} role="option">{item()}</li>}</For>
      </ul>
    </If>
  </div>;
}
```

## Sık yapılan hatalar

- Home / End'in Ctrl olmadan çalışmasını beklemek: onlar metin alanına aittir.
- Vurgulanan seçeneği görünüme kaydırmamak (`onMove`): vurgu ekran dışına çıkar.
- `active` için düz sayı vermek: işleyici ona yazdığı için sinyal olmalıdır.
