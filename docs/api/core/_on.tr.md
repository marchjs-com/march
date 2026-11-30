`_on(el, name, handler)` bir derleyici çıktı hedefidir: bir öğeye düz olay işleyicisi bağlar. Derleyici bunu, değiştirici
(modifier) içermeyen camelCase olay prop'ları için üretir: `onClick={fn}`, `onInput={fn}`, `onKeyDown={fn}`. (İki nokta
biçimi `on:click|prevent={fn}` değiştirici desteklediği için `_prop`'tan geçer.) `h()` de kullanır. JSX prop'unu siz
yazarsınız, `_on`'u çağırmazsınız.

## Ne zaman kullanılır

Elle değil. JSX'te yaygın durum için `onClick={…}`, değiştirici ya da doğrudan dinleyici gerektiğinde
`on:click|prevent|once={…}` yazın.

## Nasıl çalışır

`_on`, olaya ve öğenin nerede durduğuna göre iki farklı şey yapar:

- **Devredilmiş (delegated)** (`click`, `dblclick`, `input`, `keydown`, `keyup` olayları, `render()` ile bağlanmış bir ağacın
  içindeki öğede): işleyici öğenin üzerinde saklanır ve belgedeki, olay türü başına tek bir dinleyici onu çalıştırır.
  Gezinti gerçek hedeften başlayıp üst öğelere baloncuk (bubble) sırasıyla çıkar; `stopPropagation()` durdurur;
  `e.currentTarget` doğrudan dinleyicide olduğu gibi işleyiciyi taşıyan öğedir. Bu, öğe başına bir dinleyiciyi
  kazandırır; binlerce satırlık listede önemlidir. Kaldırılacak bir şey yoktur: işleyici öğeyle birlikte gider.
- **Doğrudan** (diğer tüm olaylar ya da `render()` ağacı yoksa): öğeye `addEventListener`. Dinleyici, sahip (bileşen)
  temizlenince kaldırılır.

İki durumda da işleyici `this` öğe olacak biçimde ve `batch()` içinde çağrılır; yani işleyicideki birkaç sinyal yazımı
sayfayı bir kez günceller. `null`, `undefined` veya `false` işleyici yok sayılır. Geliştirmede fonksiyon olmayan başka her
şey `TypeError` fırlatır.

## Parametreler

- `el` — öğe.
- `name` — `on` olmadan küçük harfli olay adı (`"click"`).
- `handler` — `(event) => void` fonksiyonu.

## Örnek

```tsx
export function Counter() {
  let $n = 0;
  return (
    <div>
      {/* onClick: delegated; both writes below cause one update */}
      <button onClick={() => { $n++; $n++; }}>Add two</button>
      {/* on:pointerenter: a direct listener, for an event that is not delegated */}
      <span on:pointerenter={() => console.log("hover")}>{$n}</span>
    </div>
  );
}
```

## Sık yapılan hatalar

- Fonksiyon yerine çağrı vermek (`onClick={save()}` yerine `onClick={save}`): işleyici fonksiyon olmalıdır, yoksa geliştirmede
  hata fırlatır.
- Bir üst öğenin `on:click` doğrudan dinleyicisini `e.stopPropagation()` ile durdurmaya güvenmek: devredilmiş işleyiciler
  belgeden çalışır; yukarı çıkarken doğrudan dinleyiciler önce çalışmış olur. İki öğede de aynı biçimi kullanın.
