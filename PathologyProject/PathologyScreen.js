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

    // حالات معالجة الـ AI والتحليل (Stage II & III)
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

    // === دالة التحليل وإرسال الطلبات للسيرفر (Stage II & III) ===
    const handleAnalyse = async () => {
        if (!selectedSlide) return;
        setIsAnalysing(true);
        
        try {
            const formData = new FormData();
            formData.append('image', {
                uri: selectedSlide.uri,
                type: 'image/jpeg',
                name: selectedSlide.fileName || 'slide.jpg'
            });

            const SERVER_URL = 'http://10.0.2.2:5000'; // غيّر الآي بي إذا كنت تستخدم هاتف حقيقي

            // 1. Grayscale
            await fetch(`${SERVER_URL}/grayscale`, { method: 'POST', body: formData, headers: {'Content-Type': 'multipart/form-data'} });

            // 2. Stats
            const statsRes = await fetch(`${SERVER_URL}/stats`, { method: 'POST', body: formData, headers: {'Content-Type': 'multipart/form-data'} });
            const statsData = await statsRes.json();
            
            // 3. Classification (الذكاء الاصطناعي - Stage III)
            const classRes = await fetch(`${SERVER_URL}/classify`, { method: 'POST', body: formData, headers: {'Content-Type': 'multipart/form-data'} });
            const classData = await classRes.json();
            
            // دمج النتائج
            const finalResult = { ...statsData, classification: classData };
            setAnalysisStats(finalResult);

            // تحديث النتيجة في الـ AsyncStorage للملف الحالي
            const updatedSlides = slides.map(s => {
                if(s.id === selectedSlide.id) {
                    return { ...s, analysisResult: classData.class };
                }
                return s;
            });
            setSlides(updatedSlides);
            saveSlides(updatedSlides);

            // 4. Threshold Image
            const threshRes = await fetch(`${SERVER_URL}/threshold`, { method: 'POST', body: formData, headers: {'Content-Type': 'multipart/form-data'} });
            const blob = await threshRes.blob();
            
            const reader = new FileReader();
            reader.readAsDataURL(blob);
            reader.onloadend = () => {
                setThresholdImgUri(reader.result);
                setIsAnalysing(false);
            };

        } catch (error) {
            Alert.alert("Connection Error", "Processing failed. Make sure the server and model are running.");
            setIsAnalysing(false);
        }
    };

    if (selectedSlide) {
        return (
            <FlatList
                data={[]}
                ListHeaderComponent={
                    <View style={styles.detailContainer}>
                        <View style={styles.detailHeader}>
                            <Pressable onPress={closeDetailView} style={styles.backBtn}><Text style={styles.backBtnText}>◀ Back</Text></Pressable>
                            <Text style={styles.detailTitle}>Slide Details</Text>
                        </View>

                        <Image source={{ uri: selectedSlide.uri }} style={styles.fullScreenImage} resizeMode="contain" />
                        
                        <View style={styles.metadataCard}>
                            <Text style={styles.metaLabel}>File: <Text style={styles.metaValue}>{selectedSlide.fileName}</Text></Text>
                            <Text style={styles.metaLabel}>Uploaded: <Text style={styles.metaValue}>{selectedSlide.