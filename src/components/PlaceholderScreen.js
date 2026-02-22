import React from 'react';
import { View, Text } from 'react-native';
import styles from '../styles/styles';

function PlaceholderScreen({ title }) {
  return (
    <View style={styles.placeholderContainer}>
      <Text style={styles.placeholderTitle}>{title}</Text>
      <Text style={styles.placeholderSubtitle}>
        This screen is a placeholder port from the web app.
      </Text>
    </View>
  );
}

export default PlaceholderScreen;
