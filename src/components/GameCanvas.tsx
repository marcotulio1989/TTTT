import React, { useRef, useEffect, useState } from 'react';
import _ from 'lodash';
import * as math from '../math';
import { config } from '../config';
import { Segment } from '../mapgen';
import { Building, buildingFactory, buildingsInRangeOf } from '../building';
import { astar, PathLocation } from '../astar';
import { Quadtree } from 'quadtree-js';
import { mapStore } from '../stores/MapStore';
import { MapActions } from '../actions/MapActions';

export const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const context = useRef<CanvasRenderingContext2D | null>(null);
  const camera = useRef({ x: 0, y: -500, zoom: 0.05 * window.devicePixelRatio });
  const [segments, setSegments] = useState<Segment[]>(mapStore.getSegments());
  const [qTree, setQTree] = useState<Quadtree | null>(mapStore.getQTree());

  const onMapChange = () => {
    setSegments([...mapStore.getSegments()]);
    setQTree(mapStore.getQTree());
  };

  useEffect(() => {
    mapStore.addChangeListener(onMapChange);
    MapActions.generate(new Date().getTime());

    if (canvasRef.current) {
      context.current = canvasRef.current.getContext('2d');
      const rendererWidth = canvasRef.current.offsetWidth;
      const rendererHeight = canvasRef.current.offsetHeight;
      canvasRef.current.width = rendererWidth * window.devicePixelRatio;
      canvasRef.current.height = rendererHeight * window.devicePixelRatio;
      context.current?.scale(window.devicePixelRatio, window.devicePixelRatio);


      let animationFrameId: number;

      const animate = () => {
        if (context.current && canvasRef.current) {
          const ctx = context.current;
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

          ctx.fillStyle = '#3D7228';
          ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);

          ctx.save();
          ctx.translate(rendererWidth / 2, rendererHeight / 2);
          ctx.scale(camera.current.zoom, camera.current.zoom);
          ctx.translate(-camera.current.x, -camera.current.y);

          // Draw segments
          if (segments.length > 0) {
            for (const segment of segments) {
              ctx.strokeStyle = segment.q.color ? `#${segment.q.color.toString(16)}` : '#A1AFA9';
              ctx.lineWidth = segment.width;
              ctx.beginPath();
              ctx.moveTo(segment.r.start.x, segment.r.start.y);
              ctx.lineTo(segment.r.end.x, segment.r.end.y);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
        animationFrameId = requestAnimationFrame(animate);
      };

      animate();

      return () => {
        cancelAnimationFrame(animationFrameId);
        mapStore.removeChangeListener(onMapChange);
      };
    }
  }, []);

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />;
};
