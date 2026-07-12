import numpy as np
from sklearn.ensemble import RandomForestClassifier
import joblib

# 1. توليد بيانات وهمية (Synthetic Data) للتدريب
# الميزات المستخدمة: [mean_brightness, dark_ratio, std_dev, edge_score]
X_benign = np.random.normal(loc=[150, 20, 30, 10], scale=5, size=(30, 4))
y_benign = ['Benign'] * 30

X_malignant = np.random.normal(loc=[100, 60, 50, 25], scale=5, size=(30, 4))
y_malignant = ['Malignant'] * 30

# دمج البيانات
X = np.vstack((X_benign, X_malignant))
y = np.hstack((y_benign, y_malignant))

# 2. تدريب نموذج Random Forest
clf = RandomForestClassifier(n_estimators=100, random_state=42)
clf.fit(X, y)

# 3. حفظ النموذج في ملف لاستخدامه في السيرفر
joblib.dump(clf, 'pathology_model.pkl')
print("✅ Model trained successfully and saved as pathology_model.pkl")