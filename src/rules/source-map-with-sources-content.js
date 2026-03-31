function countLines(text) {
  if (!text) {
    return 0;
  }

  return text.split(/\r?\n/u).length;
}

export default {
  id: 'source-map-with-sources-content',
  severity: 'HIGH',
  async scan(context) {
    if (!context.relativePath.endsWith('.map') || !context.content || context.readError) {
      return [];
    }

    let parsed;
    try {
      parsed = JSON.parse(context.content);
    } catch {
      return [];
    }

    if (!Array.isArray(parsed.sourcesContent) || parsed.sourcesContent.length === 0) {
      return [];
    }

    const totalLines = parsed.sourcesContent.reduce((sum, source) => {
      if (typeof source !== 'string' || source.trim() === '') {
        return sum;
      }

      return sum + countLines(source);
    }, 0);

    if (totalLines === 0) {
      return [];
    }

    return [
      {
        message: `Source map 包含 sourcesContent，可还原完整源码 (${totalLines.toLocaleString('en-US')} 行)`,
      },
    ];
  },
};
