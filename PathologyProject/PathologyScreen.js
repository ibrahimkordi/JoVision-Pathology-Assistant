import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, Image, Alert, RefreshControl, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { launchImageLibrary } from 'react-native-image-picker';
import { generateSlideMetadata } from './pathologyUtils';

const STORAGE_KEY = '@pathology_slides';

const PathologyScreen = () => {
    const [slides, setSlides] = useState([]);
    const [selectedSlide, setSelectedSlide] = useState(null);
    const [refreshing, setRefreshing] = useState(false);

    // حالات معالجة الـ AI والتحليل (Stage II)
    const [isAnalysing, setIsAnalysing] = useState(false);
    const [analysisStats, setAnalysisStats] = useState(null);
    const [thresholdImgUri, setThresholdImgUri] = useState(null);

    useEffect(() => { loadSlides(); }, []);

    const loadSlides = async () => {
        try {
            const jsonValue = await AsyncStorage.getItem(STORAGE_KEY);
            if (jsonValue != null) setSlides(JSON.parse(jsonValue));
        } catch (e) { console.error(e); }
    };

    const saveSlides = async (updatedSlides) => {
        try { await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSlides)); } 
        catch (e) { console.error(e); }
    };

    const onRefresh = React.useCallback(async () => {
        setRefreshing(true);
        await loadSlides();
        setRefreshing(false);
    }, []);

    function handleUploadImage() {
        launchImageLibrary({ mediaType: 'photo', quality: 1 }, (response) => {
            if (response.assets && response.assets.length > 0) {
                const asset = response.assets[0];
                const newSlide = generateSlideMetadata(asset.uri, asset.fileName);
                const updated = [newSlide, ...slides];
                setSlides(updated);
                saveSlides(updated);
            }
        });
    }

    function openDetailView(slide) {
        setSelectedSlide(slide);
        setAnalysisStats(null);
        setThresholdImgUri(null);
    }

    function closeDetailView() {
        setSelectedSlide(null);
        setAnalysisStats(null);
        setThresholdImgUri(null);
    }

    function handleDelete() {
        Alert.alert("Delete Slide", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => {
                const updated = slides.filter(item => item.id !== selectedSlide.id);
                setSlides(updated); saveSlides(updated); closeDetailView();
            }}
        ]);
    }

    // === دالة التحليل وإرسال الطلبات للسيرفر (Stage II) ===
    const handleAnalyse = async () => {
        if (!selectedSlide) return;
        setIsAnalysing(true);
        
        try {
            // تجهيز الصورة كـ FormData
            const formData = new FormData();
            formData.append('image', {
                uri: selectedSlide.uri,
                type: 'image/jpeg',
                name: selectedSlide.fileName || 'slide.jpg'
            });

            const SERVER_URL = 'http://10.0.2.2:5000'; // تذكر تغييره للـ IP إذا فحصت من الموبايل

            // 1. طلب الـ Grayscale حسب تعليمات السيكونس
            await fetch(`${SERVER_URL}/grayscale`, { method: 'POST', body: formData, headers: {'Content-Type': 'multipart/form-data'} });

            // 2. طلب الـ Stats (الإحصائيات)
            const statsRes = await fetch(`${SERVER_URL}/stats`, { method: 'POST', body: formData, headers: {'Content-Type': 'multipart/form-data'} });
            const statsData = await statsRes.json();
            setAnalysisStats(statsData);

            // 3. طلب الـ Threshold (الصورة المعالجة)
            const threshRes = await fetch(`${SERVER_URL}/threshold`, { method: 'POST', body: formData, headers: {'Content-Type': 'multipart/form-data'} });
            const blob = await threshRes.blob();
            
            // تحويل الـ Blob إلى Base64 لعرضه في التطبيق
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = () => {
                setThresholdImgUri(reader.result);
                setIsAnalysing(false);
            };

        } catch (error) {
            Alert.alert("Connection Error", "Cannot connect to Flask server or image processing failed.");
            setIsAnalysing(false);
        }
    };

    if (selectedSlide) {
        return (
            <FlatList
                data={[]} // نستخدم FlatList هنا فقط لتوفير السكرولينج النظيف
                ListHeaderComponent={
                    <View style={styles.detailContainer}>
                        <View style={styles.detailHeader}>
                            <Pressable onPress={closeDetailView} style={styles.backBtn}><Text style={styles.backBtnText}>◀ Back</Text></Pressable>
                            <Text style={styles.detailTitle}>Slide Details</Text>
                        </View>

                        <Image source={{ uri: selectedSlide.uri }} style={styles.fullScreenImage} resizeMode="contain" />
                        
                        <View style={styles.metadataCard}>
                            <Text style={styles.metaLabel}>File: <Text style={styles.metaValue}>{selectedSlide.fileName}</Text></Text>
                            <Text style={styles.metaLabel}>Uploaded: <Text style={styles.metaValue}>{selectedSlide.timestamp}</Text></Text>
                        </View>

                        {/* قسم التحليل (Stage II) */}
                        <View style={styles.analysisSection}>
                            {isAnalysing ? (
                                <View style={{padding: 20}}>
                                    <ActivityIndicator size="large" color="#3498db" />
                                    <Text style={{color: '#aaa', textAlign: 'center', marginTop: 10}}>Processing pixels... this may take a moment.</Text>
                                </View>
                            ) : (
                                <>
                                    {!analysisStats && (
                                        <Pressable onPress={handleAnalyse} style={styles.analyseBtn}>
                                            <Text style={styles.analyseBtnText}>⚙️ Analyse Slide</Text>
                                        </Pressable>
                                    )}

                                    {analysisStats && (
                                        <View style={styles.statsCard}>
                                            <Text style={styles.statsTitle}>📊 Pathology Stats</Text>
                                            <Text style={styles.metaValue}>Mean Brightness: {analysisStats.mean_brightness}</Text>
                                            <Text style={styles.metaValue}>Dark Ratio: {analysisStats.dark_ratio}%</Text>
                                            <Text style={styles.metaLabel}>Flag: <Text style={{color: analysisStats.preliminary_flag === 'Abnormal' ? '#e74c3c' : '#2ecc71'}}>{analysisStats.preliminary_flag}</Text></Text>
                                        </View>
                                    )}

                                    {thresholdImgUri && (
                                        <View style={{marginTop: 15}}>
                                            <Text style={styles.statsTitle}>🔲 Binary Threshold Image</Text>
                                            <Image source={{ uri: thresholdImgUri }} style={styles.thresholdImage} resizeMode="contain" />
                                        </View>
                                    )}
                                </>
                            )}
                        </View>

                        <Pressable onPress={handleDelete} style={styles.deleteBtnFull}><Text style={styles.deleteBtnFullText}>🗑️ Delete Slide</Text></Pressable>
                    </View>
                }
            />
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>🔬 Pathology Assistant</Text>
                <Pressable onPress={handleUploadImage} style={styles.uploadBtn}><Text style={styles.uploadBtnText}>➕ Upload</Text></Pressable>
            </View>

            <FlatList
                data={slides}
                keyExtractor={(item) => item.id}
                numColumns={2}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={<Text style={styles.emptyText}>No slides uploaded yet.</Text>}
                renderItem={({ item }) => (
                    <Pressable onPress={() => openDetailView(item)} style={styles.gridItem}>
                        <Image source={{ uri: item.uri }} style={styles.gridImage} resizeMode="cover" />
                    </Pressable>
                )}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f0f4f8' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, backgroundColor: '#2c3e50' },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#fff' },
    uploadBtn: { backgroundColor: '#3498db', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 5 },
    uploadBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
    listContent: { padding: 5 },
    gridItem: { flex: 1, margin: 5, borderRadius: 8, overflow: 'hidden', backgroundColor: '#fff', elevation: 2 },
    gridImage: { width: '100%', height: 160 },
    emptyText: { textAlign: 'center', marginTop: 50, color: '#7f8c8d', fontStyle: 'italic' },
    detailContainer: { flex: 1, backgroundColor: '#000', paddingBottom: 30 },
    detailHeader: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: '#1a1a1a' },
    backBtn: { padding: 8, backgroundColor: '#333', borderRadius: 5, marginRight: 15 },
    backBtnText: { color: '#fff', fontSize: 14 },
    detailTitle: { fontSize: 18, color: '#fff', fontWeight: 'bold' },
    fullScreenImage: { width: '100%', height: 300, backgroundColor: '#111' },
    thresholdImage: { width: '100%', height: 300, backgroundColor: '#111', borderWidth: 1, borderColor: '#555', borderRadius: 8 },
    metadataCard: { backgroundColor: '#222', padding: 15, borderTopWidth: 1, borderTopColor: '#333' },
    metaLabel: { color: '#aaa', fontSize: 14, marginBottom: 5, fontWeight: 'bold' },
    metaValue: { color: '#fff', fontWeight: 'normal', marginBottom: 4 },
    analysisSection: { padding: 15 },
    analyseBtn: { backgroundColor: '#9b59b6', padding: 12, borderRadius: 6, alignItems: 'center' },
    analyseBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
    statsCard: { backgroundColor: '#2c3e50', padding: 15, borderRadius: 8, marginTop: 10 },
    statsTitle: { color: '#f1c40f', fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
    deleteBtnFull: { backgroundColor: '#e74c3c', padding: 15, alignItems: 'center', marginHorizontal: 15, borderRadius: 8, marginTop: 10 },
    deleteBtnFullText: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});

export default PathologyScreen;