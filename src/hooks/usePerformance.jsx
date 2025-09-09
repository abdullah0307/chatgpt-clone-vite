import { useEffect, useRef, useState, useCallback } from 'react';

export function usePerformance() {
  const [metrics, setMetrics] = useState({
    loadTime: 0,
    renderTime: 0,
    memoryUsage: 0
  });
  
  const startTime = useRef(performance.now());
  const renderStartTime = useRef(null);

  useEffect(() => {
    // Measure initial load time
    const loadTime = performance.now() - startTime.current;
    
    // Get memory usage if available
    const memoryUsage = performance.memory ? performance.memory.usedJSHeapSize : 0;
    
    setMetrics(prev => ({
      ...prev,
      loadTime,
      memoryUsage
    }));
  }, []);

  const startRenderMeasurement = () => {
    renderStartTime.current = performance.now();
  };

  const endRenderMeasurement = (componentName = 'Component') => {
    if (renderStartTime.current) {
      const renderTime = performance.now() - renderStartTime.current;
      console.log(`${componentName} render time: ${renderTime.toFixed(2)}ms`);
      
      setMetrics(prev => ({
        ...prev,
        renderTime
      }));
      
      renderStartTime.current = null;
    }
  };

  const measureAsyncOperation = useCallback(async (operation, operationName = 'Operation') => {
    const start = performance.now();
    try {
      const result = await operation();
      const duration = performance.now() - start;
      console.log(`${operationName} completed in: ${duration.toFixed(2)}ms`);
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      console.error(`${operationName} failed after: ${duration.toFixed(2)}ms`, error);
      throw error;
    }
  }, []);

  return {
    metrics,
    startRenderMeasurement,
    endRenderMeasurement,
    measureAsyncOperation
  };
}

export function useComponentPerformance(componentName) {
  const renderCount = useRef(0);
  const lastRenderTime = useRef(performance.now());

  useEffect(() => {
    renderCount.current += 1;
    const currentTime = performance.now();
    const timeSinceLastRender = currentTime - lastRenderTime.current;
    
    if (renderCount.current > 1) {
      console.log(`${componentName} re-rendered (${renderCount.current}) after ${timeSinceLastRender.toFixed(2)}ms`);
    }
    
    lastRenderTime.current = currentTime;
  });

  return renderCount.current;
}