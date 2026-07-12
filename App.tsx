import React from 'react';
import { SafeAreaView, StyleSheet, StatusBar } from 'react-native';
import PathologyScreen from './PathologyProject/PathologyScreen';

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2c3e50" />
      <PathologyScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f4f8' }
});