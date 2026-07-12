// دالة لتوليد كائن بيانات متكامل لكل شريحة طبية (Slide) يتم رفعها
export function generateSlideMetadata(imageUri, fileName) {
    return {
        id: new Date().getTime().toString(),
        uri: imageUri,
        // إذا لم يكن للصورة اسم من النظام، يتم توليد اسم افتراضي باستخدام الطابع الزمني
        fileName: fileName ? fileName : `pathology_slide_${new Date().getTime()}.jpg`,
        timestamp: new Date().toLocaleString(),
        analysisResult: 'Not yet analysed' // الحالة الافتراضية للمرحلة الأولى
    };
}