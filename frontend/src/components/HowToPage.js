import React from 'react';
import { Container, Typography, Box, Paper } from '@mui/material';

const HowToPage = () => {
  return (
    <Container>
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          How to Use the Crypto Tax Tracker
        </Typography>
        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6">CSV File Format</Typography>
          <Typography variant="body1" paragraph>
            To use this tool, you need to provide a CSV file with your transaction history in a specific format. The CSV file must contain the following columns:
          </Typography>
          <ul>
            <li><Typography variant="body1">`Date` - The date of the transaction. Both date format (`YYYY-MM-DD`) and datetime format (`YYYY-MM-DD HH:MM:SS`) are accepted.</Typography></li>
            <li><Typography variant="body1">`Type` - The type of transaction, either `BUY` or `SELL`.</Typography></li>
            <li><Typography variant="body1">`Asset` - The symbol of the cryptocurrency (e.g., `BTC`, `ETH`).</Typography></li>
            <li><Typography variant="body1">`Quantity` - The amount of the asset being transacted.</Typography></li>
            <li><Typography variant="body1">`Price` - The price per unit of the asset in your local currency.</Typography></li>
            <li><Typography variant="body1">`Fee` - Any fees associated with the transaction.</Typography></li>
          </ul>
        </Paper>
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6">Step-by-Step Instructions</Typography>
          <ol>
            <li><Typography variant="body1">Click the 'Choose File' button and select your formatted CSV file.</Typography></li>
            <li><Typography variant="body1">Wait for the database to initialize (a message will be displayed).</Typography></li>
            <li><Typography variant="body1">Click the 'Process Transactions' button.</Typography></li>
            <li><Typography variant="body1">The dashboard will update with a summary of your transactions, including your total gains and losses.</Typography></li>
            <li><Typography variant="body1">The tax estimation section will provide an overview of your potential capital gains tax obligations based on the FIFO (First-In, First-Out) accounting method.</Typography></li>
          </ol>
        </Paper>
      </Box>
    </Container>
  );
};

export default HowToPage;