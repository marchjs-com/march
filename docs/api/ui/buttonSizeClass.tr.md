`buttonSizeClass(size)`, bir düğme boyutu adını onu çizen CSS sınıfına çevirir: `"sm"` → `"m-btn-sm"`, `"lg"` →
`"m-btn-lg"`; `"md"` (varsayılan boyut), `null` ya da `undefined` → `undefined`. Orta boy `.m-btn`'in temel stilidir,
ek sınıf gerekmez. Eşleme tek bir fonksiyonda durur; böylece aynı `size`'ı alan `Button`, `IconButton` ve `Menu` /
`Dropdown` tetikleyicisi aynı yükseklikte olur.

Bileşen yazarları için dışa açılmış iç bir yapı taşıdır. Uygulama kodunda bileşene `size="sm"` ver; bu fonksiyona
yalnızca düğme sınıflarıyla kendi elementini çizip ona uymasını istediğinde ihtiyaç duyarsın.

## Parametreler

- `s` — `"sm"`, `"md"`, `"lg"`, `null` ya da `undefined`. IconButton'ın ek `"xs"` boyutu burada karşılanmaz
  (IconButton onu kendisi `m-btn-xs`'e çevirir).

## Dönüş değeri

Bir sınıf adı ya da `undefined`. `undefined`'ı `cx`'e ya da bir `class` dizisine vermek güvenlidir: atlanır.

## Örnek

```tsx
import { buttonSizeClass, type ButtonSize } from "march/ui";

// a <label> that looks like a button, for a hidden file input
function UploadLabel(props: { size?: ButtonSize; children?: unknown }) {
  return <label class={["m-btn", "m-btn-secondary", buttonSizeClass(props.size)]}>
    <input type="file" hidden />
    {props.children}
  </label>;
}
```

## Sık yapılan hatalar

- `"md"` için bir sınıf beklemek: yoktur; CSS'inde `.m-btn-md` yazmak hiçbir şey yapmaz.
- `"xs"` vermek: `undefined` döner. Çok küçük boyut yalnızca IconButton'da vardır.
