`isIconDef(x)` tek bir soruyu yanıtlar: bu değer `defineIcon` ile yapılmış (ya da `march/icons`'un dışa aktardığı
ikonlardan biri olan) bir ikon nesnesi mi? `true` ya da `false` döner ve TypeScript'te değeri `IconDef`'e daraltır.
"Ya ikon ya başka bir şey" kabul eden bileşenler, kendilerine verilen değeri nasıl çizeceklerine bununla karar verir.

## Ne zaman kullanılır

- Kendi bileşeninin `icon` prop'u ikon nesnesi, metin (emoji), düğüm ya da hiçbiri olabiliyorsa ve ona göre dallanman
  gerekiyorsa.
- Bir yapılandırmadan ya da eklentiden gelen ikonu `<Icon of={…}>`'a vermeden önce doğrulamak için.
- Prop her zaman ikonsa denetimi atla ve tipini `IconDef` yap.

## Nasıl çalışır

`instanceof` değil, yapısal bir denetimdir: değer null olmayan bir nesne olmalı, `d`'si dizi ve `name`'i metin olmalıdır.
`defineIcon` kullanmadan elle yazdığın nesne dahil bu şekle uyan her nesne geçer; `d` içindeki şekillere bakılmaz. DOM
okunmaz ve hiç hata fırlatmaz.

## Parametreler

- `x` — herhangi bir değer.

## Dönüş değeri

`boolean`; tip olarak `x is IconDef` koruyucusu.

## Örnek

```tsx
import { isIconDef, Icon, users } from "march/icons";

// a component that takes an icon, an emoji or a node
function Badge(props: { icon?: unknown; children?: unknown }) {
  const mark = () => {
    const i = props.icon;
    if (isIconDef(i)) return <Icon of={i} />;      // an icon object
    if (typeof i === "string") return <span>{i}</span>; // an emoji or short text
    return i as Node | null;                         // anything else is passed through
  };
  return <span class="badge">{mark()}{props.children}</span>;
}

// <Badge icon={users}>Ekip</Badge>   <Badge icon="🔥">Sıcak</Badge>
```

## Sık yapılan hatalar

- `"chevron-down"` gibi bir ikon adına uygulamak: metin ikon nesnesi değildir, sonuç `false` olur. Adları
  `march/icons/packs`'ten `icon()` ile çöz.
- `true` sonucunun ikonun bir şey çizdiği anlamına geldiğini sanmak: `d`'si boş bir tanım da geçer.
