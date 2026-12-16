import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

interface OnboardingDemoVideoProps {
  maxHeight: number;
  errorColor: string;
}

export default function OnboardingDemoVideo({ maxHeight, errorColor }: OnboardingDemoVideoProps) {
  const { width: windowWidth } = useWindowDimensions();
  const player = useVideoPlayer(require('../assets/videos/fxsnap-demo.mov'), (videoPlayer) => {
    videoPlayer.muted = true;
    videoPlayer.loop = true;
  });
  const [playbackError, setPlaybackError] = useState('');
  const frameHeight = Math.min(maxHeight, (windowWidth - 44) * 19 / 9);
  const frameWidth = frameHeight * 9 / 19;

  useEffect(() => {
    const playWhenReady = () => {
      if (player.status === 'readyToPlay') player.play();
    };
    const subscription = player.addListener('statusChange', ({ status, error }) => {
      if (status === 'readyToPlay') {
        player.play();
        setPlaybackError('');
      } else if (status === 'error') {
        setPlaybackError(error?.message ?? 'The demo video could not be played on this device.');
      }
    });
    playWhenReady();
    return () => subscription.remove();
  }, [player]);

  return (
    <View style={[styles.frame, { height: frameHeight, width: frameWidth }]}>
      <VideoView
        player={player}
        nativeControls={false}
        contentFit="contain"
        style={styles.video}
        accessibilityLabel="FXSnap product demonstration video"
      />
      {playbackError ? (
        <Text accessibilityRole="alert" style={[styles.error, { color: errorColor }]}>
          {playbackError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 3,
    borderColor: '#303438',
    borderRadius: 34,
    backgroundColor: '#080A0B',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    alignSelf: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  video: { width: '100%', height: '100%', borderRadius: 30, overflow: 'hidden' },
  error: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 28,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    fontFamily: 'Inter_500Medium',
  },
});
