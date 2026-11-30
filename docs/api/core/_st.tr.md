`_st(t, parent, before, value)` bir derleyici çıktı hedefidir: şablonun dinamik bir metin parçasını, örneğin
`<p>Total: {$count}</p>` içindeki `{$count}`'u, şablonun ortak etkisi içinde çizer. Onu çağırmazsınız; JSX'te `{ifade}`
yazarsınız.

## Çözdüğü sorun

Şablondaki bir `{ifade}` metin (`"Ada"`, `42`) ya da çizilebilen başka bir şey üretebilir: öğe, dizi, `null`, iç içe
bileşen. Yaygın durum olan metin ya da sayı neredeyse hiçbir şeye mal olmamalıdır: bir metin düğümü ve güncellemede tek
`data` ataması. `_st` metne ucuz yolu verir ve geri kalan her şeyi de yönetir.

## Nasıl çalışır

`t = _st(t, parent, before, value)` biçiminde çağrılır; `t` parçanın kendi metin düğümüdür (ilk çağrıda null), `before` önüne
yerleşeceği düğümdür.

- **İlk çağrı, metin ya da sayı**: değeri taşıyan tek bir metin düğümü oluşturur, ekler ve döndürür. Düğümde başka hiçbir
  şey saklanmaz.
- **Sonraki çağrı, metin ya da sayı**: yeni metni en son yazılanla karşılaştırır (düğümden bir kez okunur, sonra düğümdeki
  bir JavaScript alanında tutulur) ve `data`'yı yalnızca farklıysa yazar. Değişimde sadece metin düğümü yazılır.
- **Başka her şey** (öğe, dizi, `null`, fonksiyon sonucu): parça bir *bölge* olur: metin düğümünün ardına bir bitiş yorum
  işaretçisi eklenir, ikisi arasındaki önceki içerik temizlenir ve yeni değer normal `insert` ile araya yerleştirilir.
  Bölge sonradan yine metin alırsa aynı bölge yolundan geçer.

`_st`'yi çağıran etki şablonun ortak etkisidir; izlemeyi orası yapar. Parça bütün güncellemelerde yerinde kalır; kardeşlerin
sırası bozulmaz.

## Parametreler

- `t` — son çağrıdaki parçanın metin düğümü; ilk seferde `null`.
- `parent` — parçayı taşıyan öğe.
- `before` — önüne eklenecek kardeş (`null` sona demektir).
- `value` — çizilecek şey.

## Dönüş değeri

Parçanın metin düğümü; bir sonraki seferde `t` olarak verilir.

## Örnek

```tsx
export function Total(props: { items: number[] }) {
  // The text part {sum} is drawn by _st: a number updates one text node; if it became an element it would still work
  const sum = props.items.reduce((a, b) => a + b, 0);
  return <p>Total: {sum}</p>;
}
```

## Sık yapılan hatalar

- `_st`'yi elle yazılan DOM kodunda kullanmak: `insert(parent, value, before)` (çağırdığı bölge mantığı) ya da düz
  `textContent` kullanın.
