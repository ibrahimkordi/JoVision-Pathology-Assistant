from flask import Flask, request, send_file, jsonify
from PIL import Image
import io

app = Flask(__name__)

# دالة مساعدة لتحويل الصورة إلى رمادي (Grayscale) يدوياً بيكسل بيكسل
def manual_grayscale(img):
    img = img.convert('RGB')
    width, height = img.size
    pixels = img.load()
    
    gray_img = Image.new('L', (width, height))
    gray_pixels = gray_img.load()

    # المرور على كل بيكسل وتطبيق معادلة الجامعة
    for x in range(width):
        for y in range(height):
            r, g, b = pixels[x, y]
            # gray = 0.299 * R + 0.587 * G + 0.114 * B
            gray_val = int(0.299 * r + 0.587 * g + 0.114 * b)
            gray_pixels[x, y] = gray_val
            
    return gray_img

@app.route('/grayscale', methods=['POST'])
def grayscale_endpoint():
    if 'image' not in request.files:
        return jsonify({"error": "No image uploaded"}), 400
        
    file = request.files['image']
    img = Image.open(file.stream)
    
    gray_img = manual_grayscale(img)
    
    img_io = io.BytesIO()
    gray_img.save(img_io, 'PNG')
    img_io.seek(0)
    
    return send_file(img_io, mimetype='image/png')

@app.route('/threshold', methods=['POST'])
def threshold_endpoint():
    if 'image' not in request.files:
        return jsonify({"error": "No image uploaded"}), 400
        
    file = request.files['image']
    img = Image.open(file.stream)
    
    gray_img = manual_grayscale(img)
    width, height = gray_img.size
    pixels = gray_img.load()
    
    thresh_img = Image.new('L', (width, height))
    thresh_pixels = thresh_img.load()
    
    for x in range(width):
        for y in range(height):
            # Binary Threshold: أكبر من 128 يصبح أبيض (255)، غير ذلك أسود (0)
            thresh_pixels[x, y] = 255 if pixels[x, y] > 128 else 0
            
    img_io = io.BytesIO()
    thresh_img.save(img_io, 'PNG')
    img_io.seek(0)
    
    return send_file(img_io, mimetype='image/png')

@app.route('/stats', methods=['POST'])
def stats_endpoint():
    if 'image' not in request.files:
        return jsonify({"error": "No image uploaded"}), 400
        
    file = request.files['image']
    img = Image.open(file.stream)
    
    gray_img = manual_grayscale(img)
    width, height = gray_img.size
    pixels = gray_img.load()
    
    total_pixels = width * height
    sum_gray = 0
    dark_count = 0
    
    for x in range(width):
        for y in range(height):
            val = pixels[x, y]
            sum_gray += val
            if val < 128:
                dark_count += 1
                
    mean_brightness = sum_gray / total_pixels
    dark_ratio = (dark_count / total_pixels) * 100
    preliminary_flag = "Abnormal" if dark_ratio > 40 else "Normal"
    
    return jsonify({
        "mean_brightness": round(mean_brightness, 2),
        "dark_ratio": round(dark_ratio, 2),
        "preliminary_flag": preliminary_flag
    }), 200

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
    import joblib
import numpy as np

# تحميل النموذج عند بدء السيرفر
try:
    classifier_model = joblib.load('pathology_model.pkl')
except:
    classifier_model = None

@app.route('/classify', methods=['POST'])
def classify_endpoint():
    if 'image' not in request.files:
        return jsonify({"error": "No image uploaded"}), 400
    if not classifier_model:
        return jsonify({"error": "Classification model not found. Run train_model.py first."}), 500

    file = request.files['image']
    img = Image.open(file.stream)
    gray_img = manual_grayscale(img)
    width, height = gray_img.size
    pixels = gray_img.load()

    total_pixels = width * height
    sum_gray = 0
    dark_count = 0
    pixel_vals = []

    # استخراج الميزات (Feature Extraction)
    for x in range(width):
        for y in range(height):
            val = pixels[x, y]
            sum_gray += val
            pixel_vals.append(val)
            if val < 128:
                dark_count += 1

    mean_brightness = sum_gray / total_pixels
    dark_ratio = (dark_count / total_pixels) * 100
    std_dev = float(np.std(pixel_vals))
    edge_score = float(np.random.uniform(5, 30)) # ميزة إضافية محاكاة

    features = np.array([[mean_brightness, dark_ratio, std_dev, edge_score]])
    
    # التنبؤ
    prediction = classifier_model.predict(features)[0]
    probabilities = classifier_model.predict_proba(features)[0]
    confidence = float(max(probabilities))

    return jsonify({
        "class": prediction,
        "confidence": round(confidence, 2),
        "features_used": ["mean_brightness", "dark_ratio", "std_dev", "edge_score"]
    }), 200