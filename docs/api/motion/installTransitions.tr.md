`installTransitions()`, **`transition:` yönergesinin** adlarının hareket motoru sürümlerini kaydeder: `fade`, `slide`,
`scale`, `blur` ve `fly`. `transition:fly` taşıyan bir öğe (`<If>`, `<For>` ya da bir rota içinde) eklenirken animasyonla
girer, kaldırılmadan önce animasyonla çıkar. Kaydedilen sürümler animasyon motorundan geçer; bu yüzden genel hıza,
"hepsini duraklat"a ve azaltılmış harekete uyarlar.

## Ne zaman kullanılır

- `transition:blur` ya da `transition:fly` kullanıyorsanız: bu ikisi ancak bu çağrıdan sonra vardır.
- Çekirdekteki basit sürümler yerine motor destekli (WAAPI, compositor) `fade` / `slide` / `scale` istiyorsanız.
- Kendinizinkini tanımlamak için: `defineTransition(ad, make)`; `installTransitions()` yalnızca yerleşik beşli içindir.
- Yönlendiricinin sayfadan sayfaya animasyonları için: `pageTransitions()`; o başka bir sistemdir.

`import "march/motion/install"` de yazabilirsiniz; hem `installTransitions()` hem `installFlip()` çağrılır.

## Nasıl çalışır

Her girdi `defineTransition(name, make)` ile kaydedilir. `make(options)` **giriş** animasyonunun karelerini döndürür;
**çıkış** aynı karelerin tersten oynatılmasıdır; yani ayrılış, gelişin geriye sarılmış hâlidir. Kaldırılan öğe, çıkış
animasyonu bitene kadar DOM'da kalır, sonra kaldırılır.

| ad | giriş |
|---|---|
| `fade` | opacity 0'dan 1'e |
| `slide` | `y` px dikey kaymadan (varsayılan -8: 8 px yukarıdan başlar) soluklaşarak |
| `scale` | `start` ölçeğinden (varsayılan 0.95) soluklaşarak büyür |
| `blur` | `amount` px bulanıklıktan (varsayılan 8) keskine, soluklaşarak |
| `fly` | `x`, `y` px'ten (varsayılan 0 ve 24) soluklaşarak |

Zamanlama: giriş 220 ms, `easeOutCubic` ve isteğe bağlı `delay`; çıkış 160 ms, `easeInCubic`, gecikmesiz. Seçenekleri
yönergenin değeri olarak verin: `transition:fly={{ y: 40, duration: 400, easing: "spring" }}`. Ortak seçenekler
`duration`, `delay` (yalnız giriş) ve `easing`'dir; diğerleri (`x`, `y`, `amount`, `start`) şekle aittir.

## Dönüş değeri

Yok (`void`). Yeniden çağırmak aynı adları yeniden kaydeder (bu arada değiştirdikleriniz dahil).

## Örnek

```tsx
import { installTransitions } from "march/motion";
installTransitions(); // once at startup

export function Notice() {
  let $open = false;
  return (
    <div>
      <button on:click={() => $open = !$open}>Toggle notice</button>
      <If when={$open}>
        {/* Flies up 40 px while fading in, and does the reverse on the way out */}
        <p transition:fly={{ y: 40, duration: 350 }}>Saved</p>
      </If>
    </div>
  );
}
```

## Sık yapılan hatalar

- Kurmadan `transition:blur` ya da `transition:fly` kullanmak: ad bilinmez ve hiçbir şey canlanmaz.
- Farklı bir çıkış animasyonu beklemek: çıkış her zaman giriş karelerinin tersidir; asimetrik hareket için kendi
  karelerinizle `defineTransition` kullanın.
- `transition:`'ı akış denetimiyle eklenip kaldırılmayan bir öğeye koymak: yalnızca ekleme ve kaldırmada oynar.
