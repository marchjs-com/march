`isCollapsed(node)`, bir düzen düğümünün şeride katlanıp katlanmadığını söyler. Bir **grup**, `collapsed` bayrağı
varsa katlanmıştır; bir **bölme**, tüm çocukları katlanmışsa katlanmış sayılır. Kapalı grupların oluşturduğu bütün bir
sütunun tek şeride dönüşmesini sağlayan kural budur.

## Ne zaman kullanılır

Bir düğümün nasıl çizileceğine ya da yer kaplayıp kaplamadığına karar vermek için: `computeRects` katlanmış çocuğa yalnızca
şerit vermek için, `collapseMode` şerit yönünü seçmek için kullanır. Kendi arayüzünde bir grubun ya da dalın "kapalı"
durumu için kullan. Tek panel için `groupOf(layout, id)?.collapsed` yeter.

## Parametreler

- `node`: `layout.root`, `findNode` ya da `groups`'tan gelen bir `LayoutNode`.

## Dönüş değeri

Katlanmış grup ya da yalnızca katlanmış çocukları olan bölme için `true` (boş bölme için de `true`), aksi halde `false`.
Düzgün bir düzenin kökü asla katlanmış olmaz: `normalize` ilk grubu yeniden açar.

## Örnek

```ts
import { isCollapsed, findNode } from "march/app-ui";

// Show a badge on a toolbar button when the whole right-hand branch is folded away.
const right = findNode(layout, "s2");
const folded = right ? isCollapsed(right) : false;
```

## Sık yapılan hatalar

- Bölmede `node.collapsed` okumak: bayrak yalnızca gruplardadır, `isCollapsed` kullan.
- Bir çocuk açıkken `false` beklememek: bir çocuk açık olduğu sürece bölme açıktır.
