`defineLayout(defaults)` sana ait bir Layout bileşeni üretir: bölgeleri, köşeleri, özellikleri, başlık kalıbı ve
metinleri önceden doldurulmuş bir çerçeve. Sonucu tam olarak `Layout` gibi kullanırsın
(`<DocsLayout><Outlet/></DocsLayout>`); kullanıldığı yerde verilen her prop yine varsayılanı ezer. Bir uygulama böylece
aynı prop'ları her yerde tekrarlamadan birden çok çerçeve türüne (içindekiler tablolu belge çerçevesi, giriş için sade
bir çerçeve) sahip olur.

## Ne zaman kullanılır

- Birden çok çerçevesi olan uygulama: her tür için bir `defineLayout` (ya da `Layout.extend`).
- Varsayılan özellikler (`scrollToTop`, `routeFocus`) **olmadan** başlaması gereken çerçeve: `defineLayout({ … })`
  sıfırdan başlar; `Layout.extend({ … })` ise Layout'un varsayılanlarını korur ve üstüne ekler.
- Tek bir yerde tek seferlik değişiklik: `<Layout>`'a prop vermen yeter, yeni bileşen gerekmez.

## Nasıl çalışır

`defineLayout` bir işlev bileşeni ve onun iki üyesini döndürür:

- `defaults` — verdiğin nesne (salt okunur); testlerde ya da bir varyantı incelemek için işe yarar.
- `extend(more)` — bunun üstüne kurulan yeni bir düzen. `more` içindeki bölgeler ve ayarlar üsttekinin yerine geçer;
  `corners` köşe köşe birleşir; `features` birleştirilir: iki ayar nesnesi ada göre birleşir (alttaki kazanır, `false`
  üstteki bir özelliği kapatır), aksi hâlde alttakinin listesi ya da işlevi üsttekinin çözülmüş listesine uygulanır.

Çizerken her prop, `undefined` değilse prop'lardan, değilse `defaults`'tan alınır. Varsayılanlardaki ve prop'lardaki
`corners` birlikte gösterilir (aynı köşede prop'lar kazanır). `features`, `resolveFeatures(defaults.features,
props.features)` üzerinden geçer; yani `features={{ readingProgress: true }}` varyantın özelliklerine ekler, bir liste
ise onların yerine geçer.

Hazır `Layout` da `defineLayout({ features: { scrollToTop: true, routeFocus: true } })`'dur; `AppShell` ise
`Layout.extend({ framed: true })`.

## Parametreler

- `defaults` — herhangi bir `LayoutProps`: `top`, `header`, `nav`, `aside`, `footer`, `corners`, `features`,
  `titleTemplate`, `framed`, `mainId`, `labels`, `skipLink`, `asideToggle`, `class`. Varsayılan `{}`.

## Dönüş değeri

Bir `LayoutComponent`: `(props: LayoutProps) => Element`; `extend(more)` ve `defaults` üyeleriyle.

## Örnek

```tsx
import { defineLayout, Layout } from "march/ui";
import { Outlet } from "march/router";
import { TopBar, DocsNav, Toc } from "./chrome";

// A bare frame: no default features, just a header and a title pattern.
export const AuthLayout = defineLayout({ header: <TopBar minimal />, titleTemplate: "%s · Acme" });

// Builds on Layout: keeps back-to-top and route focus, adds a reading bar and a table of contents.
export const DocsLayout = Layout.extend({
  nav: <DocsNav />,
  aside: <Toc />,
  titleTemplate: "%s · Acme Docs",
  features: { readingProgress: true },
});

// A variant of the variant: same frame, but the header hides while scrolling down.
export const ArticleLayout = DocsLayout.extend({ features: { autoHideHeader: { after: 200 } } });

export const DocsRoot = () => <DocsLayout><Outlet /></DocsLayout>;
```

## Sık yapılan hatalar

- `defineLayout({ … })`'un başa dön ve rota odağını koruyacağını sanmak: boş başlar. Varsayılan Layout'un üstüne kurmak
  için `Layout.extend` kullan.
- Her yerleşimde yeni olması gereken JSX'i varsayılanlara koymak: bir kez oluşturulan düğüm (`header: <TopBar/>`) tek
  bir DOM düğümüdür; aynı varyanttan iki düzen aynı anda ekrandaysa onu paylaşır ve birinden ötekine taşır. Bu durumda
  bir işlev ver (`header: () => <TopBar/>`); bölge çizilirken çağrılır.
- Tek bir metni değiştirmek için `extend`'e `labels` vermek: `labels` birleşmez, bütünüyle değişir. İkisi de
  gerekiyorsa hem `skip` hem `panel` ver.
