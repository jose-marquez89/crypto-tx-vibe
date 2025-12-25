import React, { useState, useEffect } from 'react';
import {
  Container, Typography, Box, Button, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress,
  Accordion, AccordionSummary, AccordionDetails
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import * as duckdb from '@duckdb/duckdb-wasm';

const AppPage = () => {
  const [file, setFile] = useState(null);
  const [db, setDb] = useState(null);
  const [dbStatus, setDbStatus] = useState('initializing');
  const [isProcessing, setIsProcessing] = useState(false);
  const [capitalGains, setCapitalGains] = useState(null);
  const [error, setError] = useState(null);
  const [detailedError, setDetailedError] = useState(null);

  useEffect(() => {
    const initDb = async () => {
      try {
        setDbStatus('initializing');
        const workerUrl = new URL('duckdb-browser-eh.worker.js', window.location.origin);
        const wasmUrl = new URL('duckdb-eh.wasm', window.location.origin);
        const worker = new Worker(workerUrl.toString());
        const logger = new duckdb.ConsoleLogger();
        const db = new duckdb.AsyncDuckDB(logger, worker);
        await db.instantiate(wasmUrl.toString());
        setDb(db);
        setDbStatus('ready');
      } catch (e) {
        console.error("DB Instantiation Error:", e);
        setError("Error initializing the database. Please try refreshing the page.");
        setDetailedError(e);
        setDbStatus('error');
      }
    };
    initDb();
  }, []);

  const handleFileChange = (event) => {
    setFile(event.target.files[0]);
    setCapitalGains(null);
    setError(null);
    setDetailedError(null);
  };

  const calculateFifoGains = (transactions) => {
    const gainsByAsset = {};
    const txByAsset = transactions.reduce((acc, tx) => {
      if (!acc[tx.Asset]) {
        acc[tx.Asset] = { buys: [], sells: [] };
      }
      const txWithFee = { ...tx, Fee: tx.Fee || 0 };
      if (tx.Type === 'BUY') acc[tx.Asset].buys.push(txWithFee);
      else if (tx.Type === 'SELL') acc[tx.Asset].sells.push(txWithFee);
      return acc;
    }, {});

    for (const asset in txByAsset) {
      let buys = txByAsset[asset].buys.sort((a, b) => new Date(a.Date) - new Date(b.Date));
      const sells = txByAsset[asset].sells.sort((a, b) => new Date(a.Date) - new Date(b.Date));
      let totalGain = 0;

      for (const sell of sells) {
        let sellQuantity = sell.Quantity;
        let costBasis = 0;

        for (let i = 0; i < buys.length && sellQuantity > 0; i++) {
          const buy = buys[i];
          if (new Date(buy.Date) > new Date(sell.Date)) continue;

          const quantityToProcess = Math.min(sellQuantity, buy.Quantity);
          if (quantityToProcess <= 0) continue;

          costBasis += quantityToProcess * buy.Price + (quantityToProcess / buy.Quantity) * buy.Fee;
          buy.Quantity -= quantityToProcess;
          sellQuantity -= quantityToProcess;
        }
        
        const proceeds = (sell.Quantity * sell.Price) - sell.Fee;
        totalGain += proceeds - costBasis;
        buys = buys.filter(b => b.Quantity > 0);
      }
      gainsByAsset[asset] = totalGain;
    }
    return Object.entries(gainsByAsset).map(([Asset, total_gain]) => ({ Asset, total_gain }));
  };

  const readFileAsText = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(file);
    });
  };

  const handleFileUpload = async () => {
    if (!file || !db) return;

    setIsProcessing(true);
    setError(null);
    setDetailedError(null);
    let conn;

    try {
      const csvData = await readFileAsText(file);
      // Register the file on the main DB instance BEFORE connecting
      await db.registerFileText('transactions.csv', csvData);
      
      conn = await db.connect();
      
      const query = `SELECT "Date"::VARCHAR as "Date", "Type", "Asset", "Quantity", "Price", "Fee" FROM 'transactions.csv'`;
      const result = await conn.query(query);
      const transactions = result.toArray().map(row => row.toJSON());
      const gains = calculateFifoGains(transactions);
      setCapitalGains(gains);
    } catch (e) {
      console.error("Processing Error:", e);
      setError('Could not process CSV. Please check the file format and column names.');
      setDetailedError(e);
      setCapitalGains(null);
    } finally {
      if (conn) {
        await conn.close();
      }
      // Drop the file from the virtual file system to clean up
      if (db) {
        await db.dropFile('transactions.csv');
      }
      setIsProcessing(false);
    }
  };

  return (
    <Container>
      <Box sx={{ my: 4 }}>
        <Typography variant="h2" component="h1" gutterBottom>Crypto Tax Tracker</Typography>
        <Typography variant="h5" component="h2" gutterBottom>Your simple solution for tracking crypto gains and losses.</Typography>
        <Typography variant="body1" paragraph>
          Upload a CSV of your transaction history to get an overview of your portfolio's performance and an estimation of your capital gains. All processing is done in your browser, and your data is never uploaded to any server.
        </Typography>

        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6">Upload Your CSV</Typography>
          <input type="file" accept=".csv" onChange={handleFileChange} style={{ display: 'block', margin: '10px 0' }} />
          <Box sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
            <Button variant="contained" onClick={handleFileUpload} disabled={!file || dbStatus !== 'ready' || isProcessing}>
              {isProcessing ? <CircularProgress size={24} /> : 'Process Transactions'}
            </Button>
            {dbStatus === 'initializing' && (
              <Box sx={{ display: 'flex', alignItems: 'center', ml: 2 }}>
                <CircularProgress size={24} sx={{ mr: 1 }} />
                <Typography variant="body2">Initializing database...</Typography>
              </Box>
            )}
             {dbStatus === 'error' && (
              <Box sx={{ display: 'flex', alignItems: 'center', ml: 2 }}>
                <Typography variant="body2" color="error">Database failed to load. Please refresh.</Typography>
              </Box>
            )}
          </Box>
        </Paper>

        {error && (
          <Paper sx={{ p: 2, mt: 2, backgroundColor: 'error.dark' }}>
            <Typography color="white">{error}</Typography>
            {detailedError && (
              <Accordion sx={{ mt: 2, bgcolor: '#333', color: 'white' }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ color: 'white' }} />}>
                  <Typography variant="body2">See details</Typography>
                </AccordionSummary>
                <AccordionDetails>
                  <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    {detailedError.toString()}
                  </Box>
                </AccordionDetails>
              </Accordion>
            )}
          </Paper>
        )}

        {capitalGains && (
          <Paper sx={{ p: 2, mt: 2 }}>
            <Typography variant="h6">Capital Gains by Asset</Typography>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Asset</TableCell>
                    <TableCell align="right">Total Gain/Loss</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {capitalGains.map((row, index) => (
                    <TableRow key={index}>
                      <TableCell component="th" scope="row">{row.Asset}</TableCell>
                      <TableCell align="right">{typeof row.total_gain === 'number' ? row.total_gain.toFixed(2) : row.total_gain}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        )}
      </Box>
    </Container>
  );
};

export default AppPage;