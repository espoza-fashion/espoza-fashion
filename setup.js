function choosePhotos(){
 const ready=new Set()
 $('main').innerHTML=`<div class="setup"><h2>ESPOZA</h2><p>${t('اختاري الصور الخمس من جهازك. تبقى الصور داخل هذه الصفحة فقط حتى إعادة التحميل.|Select the five photos locally. They stay in this tab until reload.|בחרו חמש תמונות מהמכשיר. הן יישארו בעמוד עד לטעינה מחדש.')}</p>${items.map((x,i)=>`<label>${x.n[l]} · ${x.c[0][l]}<input type="file" accept="image/jpeg,image/png,image/webp" data-index="${i}"></label>`).join('')}<button class="primary" disabled>${t('فتح المعاينة|Open preview|פתיחת התצוגה')}</button></div>`
 const start=$('.setup button')
 start.onclick=render
 document.querySelectorAll('input[type=file]').forEach(input=>input.onchange=async()=>{
 const i=Number(input.dataset.index),file=input.files[0]
 if(!file)return
 ready.delete(i);start.disabled=true
 const photo=new Image()
 photo.src=URL.createObjectURL(file)
 try{await photo.decode()}catch{input.value='';return}
 input.parentNode.querySelector('img')?.remove()
 input.parentNode.append(photo)
 items[i].a[0]=photo.src
 ready.add(i)
 start.disabled=ready.size!==5
 })
}
