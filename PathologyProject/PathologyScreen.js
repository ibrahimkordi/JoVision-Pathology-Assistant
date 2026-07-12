import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, FlatList, Pressable, Image, Alert, RefreshControl, Dimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { launchImageLibrary } from 'react-native-image-picker';
import { generateSlideMetadata } from './pathologyUtils';

const STORAGE_KEY = '@pathology_slides';
const windowWidth = Dimensions.get('window').width;

const PathologyScreen = () => {
    // حالة حفظ الصور المرفوعة
    const [slides, setSlides] = useState([]);
    
    // حالة التبديل بين شاشة المعرض وشاشة تفاصيل الصورة
    const [selectedSlide, setSelectedSlide] = useState(null);
    
    // حالة شريط التحديث (Pull-to-refresh)
    const [refreshing, setRefreshing] = useState(false);

    useEffect(function() {
        loadSlides();
    }, []);

    const loadSlides = async () => {
        try {
            const jsonValue = await AsyncStorage.getItem(STORAGE_KEY);
            if (jsonValue != null) {
                setSlides(JSON.parse(jsonValue));
            }
        } catch (e) {
            Alert.alert("Error", "Failed to load slides from storage.");
        }
    };

    const saveSlides = async (updatedSlides) => {
        try {
            await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSlides));
        } catch (e) {
            Alert.alert("Error", "Failed to save slides.");
        }
    };

    const onRefresh = React.useCallback(async () => {
        setRefreshing(true);
        await loadSlides();
        setRefreshing(false);
    }, []);

    // دالة فتح معرض الهاتف واختيار صورة الشريحة الطبية
    function handleUploadImage() {
        const options = {
            mediaType: 'photo',
            quality: 1,
        };

        launchImageLibrary(options, function(response) {
            if (response.didCancel) {
                console.log('User cancelled image picker');
            } else if (response.errorCode) {
                Alert.alert("ImagePicker Error: ", response.errorMessage);
            } else if (response.assets && response.assets.length > 0) {
                const asset = response.assets[0];
                const newSlide = generateSlideMetadata(asset.uri, asset.fileName);
                
                const updated = [newSlide, ...slides];
                setSlides(updated);
                saveSlides(updated);
            }
        });
    }

    // دالة فتح الشاشة التفصيلية للصورة
    function openDetailView(slide) {
        setSelectedSlide(slide);
    }

    // دالة العودة لمعرض الصور
    function closeDetailView() {
        setSelectedSlide(null);
    }

    // دالة حذف صورة بعد التأكيد بـ Alert
    function handleDelete() {
        if (!selectedSlide) return;

        Alert.alert(
            "Delete Slide",
            "Are you sure you want to delete this pathology slide?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Delete", 
                    style: "destructive",
                    onPress: () => {
                        const updated = slides.filter(item => item.id !== selectedSlide.id);
                        setSlides(updated);
                        saveSlides(updated);
                        closeDetailView();
                    }
                }
            ]
        );
    }

    // === الشاشة التفصيلية (Detail View) ===
    if (selectedSlide) {
        return (
            <View style={styles.detailContainer}>
                <View style={styles.detailHeader}>
                    <Pressable onPress={closeDetailView} style={styles.backBtn}>
                        <Text style={styles.backBtnText}>◀ Back to Gallery</Text>
                    </Pressable>
                    <Text style={styles.detailTitle}>Slide Details</Text>
                </View>

                <Image source={{ uri: selectedSlide.uri }} style={styles.fullScreenImage} resizeMode="contain" />
                
                <View style={styles.metadataCard}>
                    <Text style={styles.metaLabel}>File: <Text style={styles.metaValue}>{selectedSlide.fileName}</Text></Text>
                    <Text style={styles.metaLabel}>Uploaded: <Text style={styles.metaValue}>{selectedSlide.timestamp}</Text></Text>
                    <Text style={styles.metaLabel}>Analysis: <Text style={styles.analysisNotReady}>{selectedSlide.analysisResult}</Text></Text>
                </View>

                <Pressable onPress={handleDelete} style={styles.deleteBtnFull}>
                    <Text style={styles.deleteBtnFullText}>🗑️ Delete Slide</Text>
                </Pressable>
            </View>
        );
    }

    // === شاشة المعرض الرئيسية (Gallery View) ===
    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>🔬 Pathology Assistant</Text>
                <Pressable onPress={handleUploadImage} style={styles.uploadBtn}>
                    <Text style={styles.uploadBtnText}>➕ Upload</Text>
                </Pressable>
            </View>

            <FlatList
                data={slides}
                keyExtractor={(item) => item.id}
                numColumns={2}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <Text style={styles.emptyText}>No slides uploaded yet. Press ➕ to add.</Text>
                }
                renderItem={function({ item }) {
                    return (
                        <Pressable onPress={() => openDetailView(item)} style={styles.gridItem}>
                            <Image source={{ uri: item.uri }} style={styles.gridImage} resizeMode="cover" />
                        </Pressable>
                    );
                }}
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
    gridImage: { width: '100%', height: 160 }, // ارتفاع ثابت حسب شروط التاسك
    emptyText: { textAlign: 'center', marginTop: 50, color: '#7f8c8d', fontStyle: 'italic' },
    
    // ستايلات الشاشة التفصيلية
    detailContainer: { flex: 1, backgroundColor: '#000' },
    detailHeader: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: '#1a1a1a' },
    backBtn: { padding: 8, backgroundColor: '#333', borderRadius: 5, marginRight: 15 },
    backBtnText: { color: '#fff', fontSize: 14 },
    detailTitle: { fontSize: 18, color: '#fff', fontWeight: 'bold' },
    fullScreenImage: { flex: 1, width: '100%' },
    metadataCard: { backgroundColor: '#222', padding: 15, borderTopWidth: 1, borderTopColor: '#333' },
    metaLabel: { color: '#aaa', fontSize: 14, marginBottom: 5, fontWeight: 'bold' },
    metaValue: { color: '#fff', fontWeight: 'normal' },
    analysisNotReady: { color: '#f39c12', fontStyle: 'italic', fontWeight: 'bold' },
    deleteBtnFull: { backgroundColor: '#e74c3c', padding: 15, alignItems: 'center', margin: 15, borderRadius: 8 },
    deleteBtnFullText: { color: '#fff', fontSize: 16, fontWeight: 'bold' }
});

export default PathologyScreen;